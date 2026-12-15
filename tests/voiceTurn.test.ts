import { describe, expect, it } from 'vitest';
import { isVoiceTurn, matchSpoken, numbersIn } from '../src/engine/voiceTurn';

describe('segments vocaux', () => {
  it('répartit selon le pourcentage', () => {
    const count = (p: number, n = 10) => Array.from({ length: n }, (_, i) => isVoiceTurn(i, p)).filter(Boolean).length;
    expect(count(0)).toBe(0);
    expect(count(20)).toBe(2);
    expect(count(50)).toBe(5);
    expect(count(60)).toBe(6);
    expect(isVoiceTurn(0, 20)).toBe(false);
  });
});

describe('réponse dite à voix haute', () => {
  it('lit les nombres en chiffres et en lettres', () => {
    expect(numbersIn('12 euros')).toEqual([12]);
    expect(numbersIn('vingt cinq')).toEqual([25]);
    expect(numbersIn('quatre-vingts')).toEqual([80]);
    expect(numbersIn('soixante dix')).toEqual([70]);
    expect(numbersIn('trois cents')).toEqual([300]);
    expect(numbersIn('twenty one')).toEqual([21]);
  });
  it('trouve la réponse numérique', () => {
    expect(matchSpoken('quatre euros', ['3 €', '4 €', '5 €'])).toBe(1);
    expect(matchSpoken('je pense que c\'est 5', ['3 €', '4 €', '5 €'])).toBe(2);
    expect(matchSpoken('euh', ['3 €', '4 €', '5 €'])).toBeNull();
  });
  it('trouve la réponse en texte, sans accent ni casse', () => {
    expect(matchSpoken('Le matin', ['La nuit', 'Le matin', 'Le soir'])).toBe(1);
    expect(matchSpoken('un demi', ['un demi', 'un quart', 'un tiers'])).toBe(0);
  });
  it('refuse quand plusieurs réponses correspondent', () => {
    expect(matchSpoken('le matin ou le soir', ['La nuit', 'Le matin', 'Le soir'])).toBeNull();
    expect(matchSpoken('3 et 4', ['3', '4', '5'])).toBeNull();
  });
});

describe('reconnaissance selon la langue', () => {
  it('le français exige Web Speech ; une panne le désactive pour de bon', async () => {
    const store: Record<string, string> = {};
    (globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => (store[k] = v) };
    class Fake {}
    (globalThis as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition = Fake;
    const r = await import('../src/lib/recognition');
    expect(r.canRecognizeLang('fr-FR')).toBe(true);
    r.markFrenchBroken();
    expect(r.canRecognizeLang('fr-FR')).toBe(false);
    delete (globalThis as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition;
    expect(r.canRecognizeLang('fr-FR')).toBe(false);
  });
});

describe('modèle local : jamais de plantage', () => {
  it('bloque le chargement après un plantage ou sur un appareil à peu de mémoire', async () => {
    const store: Record<string, string> = {};
    (globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => (store[k] = v), removeItem: (k: string) => delete store[k] };
    Object.defineProperty(globalThis, 'navigator', { value: { deviceMemory: 8 }, configurable: true });
    const { localAllowed } = await import('../src/lib/localRecognition');
    expect(localAllowed()).toBe(true);
    store['couyaya.asr.loading'] = '1'; // l'onglet a planté pendant le chargement
    expect(localAllowed()).toBe(false);
    expect(localAllowed()).toBe(false); // et reste bloqué
    delete store['couyaya.asr.localblocked'];
    Object.defineProperty(globalThis, 'navigator', { value: { deviceMemory: 2 }, configurable: true });
    expect(localAllowed()).toBe(false);
  });
});
