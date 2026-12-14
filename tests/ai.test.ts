import { describe, expect, it, vi } from 'vitest';
import { gemini } from '../src/lib/ai/gemini';
import { diagnoseUpload } from '../src/lib/ai/pipeline';
import { aiSettings, buildPrompt, parseDiagnosis } from '../src/lib/ai/provider';
import { findSensitive, sensitiveWords } from '../src/lib/ocr';

const concepts = [{ id: 'geo.aire-rectangle', name: 'Aire du rectangle' }, { id: 'geo.perimetre-rectangle', name: 'Périmètre' }];
const image = new Blob([new Uint8Array([1, 2, 3])], { type: 'image/png' });

describe('contrôle OCR des mots sensibles', () => {
  it('trouve prénom, école, accents et petites erreurs de lecture', () => {
    expect(findSensitive('Exercice 3 — Léa Dupont, CM2', ['Léa'])).toEqual(['Léa']);
    expect(findSensitive('école Jean Moulin', ['École Jean-Moulin'])).toEqual(['École Jean-Moulin']);
    expect(findSensitive('Mart1n a trouvé 12', ['Martin'])).toEqual(['Martin']);
    expect(findSensitive('Calcule l’aire du rectangle', ['Léa', 'Martin'])).toEqual([]);
  });
  it('ignore les mots trop courts et fusionne la liste', () => {
    expect(sensitiveWords(['Lu', 'Léa'], ['  Paris ', 'ab'])).toEqual(['Léa', 'Paris']);
  });
});

describe('réponse de l’IA', () => {
  it('écarte les notions inconnues, les doublons et le JSON invalide', () => {
    const raw = '```json\n[{"conceptId":"geo.aire-rectangle","level":"weak","note":"x"},{"conceptId":"inconnu","level":"weak"},{"conceptId":"geo.aire-rectangle","level":"strong"},{"conceptId":"geo.perimetre-rectangle","level":"bof"}]\n```';
    expect(parseDiagnosis(raw, ['geo.aire-rectangle', 'geo.perimetre-rectangle'])).toEqual([{ conceptId: 'geo.aire-rectangle', level: 'weak', note: 'x' }]);
    expect(() => parseDiagnosis('pas du json', [])).toThrow();
  });
});

describe('Gemini (fetch simulé)', () => {
  const ok = (text: string) => vi.fn(async () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] }), { status: 200 }));

  it('envoie la clé en en-tête, l’image et la liste des notions — sans rien d’autre', async () => {
    const fetcher = ok('[{"conceptId":"geo.aire-rectangle","level":"weak","note":"n"}]');
    const items = await gemini('KEY', fetcher as unknown as typeof fetch).diagnose({ image, concepts });
    expect(items).toHaveLength(1);
    const [url, init] = fetcher.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).not.toContain('KEY');
    expect((init.headers as Record<string, string>)['x-goog-api-key']).toBe('KEY');
    const body = String(init.body);
    expect(body).toContain(buildPrompt(concepts).slice(0, 30));
    expect(body).toContain('AQID'); // image en base64
  });
  it('signale une erreur HTTP', async () => {
    const fetcher = vi.fn(async () => new Response('no', { status: 429 }));
    await expect(gemini('K', fetcher as unknown as typeof fetch).diagnose({ image, concepts })).rejects.toThrow('429');
  });
});

describe('chaîne complète', () => {
  const provider = { name: 'mock', diagnose: vi.fn(async () => [{ conceptId: 'geo.aire-rectangle', level: 'weak' as const, note: '' }]) };

  it('bloque avant tout envoi si un mot sensible reste lisible', async () => {
    provider.diagnose.mockClear();
    const r = await diagnoseUpload({ image, concepts, words: ['Léa'], recognize: async () => 'Nom : Léa', provider });
    expect(r).toEqual({ status: 'blocked', hits: ['Léa'] });
    expect(provider.diagnose).not.toHaveBeenCalled();
  });
  it('envoie quand le texte est propre', async () => {
    const r = await diagnoseUpload({ image, concepts, words: ['Léa'], recognize: async () => 'Exercice 2', provider });
    expect(r.status).toBe('ok');
    expect(provider.diagnose).toHaveBeenCalledOnce();
  });
});

describe('réglages locaux', () => {
  const store = () => {
    const m = new Map<string, string>();
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
  };
  it('désactivée par défaut ; il faut une clé ET l’interrupteur', () => {
    const s = aiSettings(store(), undefined);
    expect(s.enabled()).toBe(false);
    s.setEnabled(true);
    expect(s.enabled()).toBe(false);
    s.setKey(' abc ');
    expect(s.key()).toBe('abc');
    expect(s.enabled()).toBe(true);
    s.setEnabled(false);
    expect(s.enabled()).toBe(false);
  });
  it('la clé de développement (.env) suffit pour la clé, pas pour l’activer', () => {
    const s = aiSettings(store(), 'DEV');
    expect(s.key()).toBe('DEV');
    expect(s.enabled()).toBe(false);
  });
});
