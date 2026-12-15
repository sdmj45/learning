import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { describe, expect, it } from 'vitest';
// @ts-expect-error module JS sans types
import { analyze, strip, SUBJECTS } from '../scripts/packs.mjs';
import { GRADES } from '../src/engine/curriculum';
import { locales } from '../src/lib/i18n';
import { templates } from '../src/lib/content';
import { bucketsFor, bucketsOfGrade, ensureTemplates, isLoaded } from '../src/lib/content/packs.svelte';
import { interactionOf } from '../src/modules';

const raw = (f: string) => parse(readFileSync(f, 'utf8'));

describe('paquets de questions par classe', () => {
  const a = analyze();
  it('chaque modèle déclaratif a un paquet « matière.classe » valide', () => {
    expect(Object.keys(a.bucketOf).length).toBeGreaterThan(100);
    for (const b of Object.values(a.buckets) as { grade: string }[]) expect(b.grade === 'any' || (GRADES as readonly string[]).includes(b.grade)).toBe(true);
  });

  it('rien ne se perd : toutes les chaînes et questions d’origine sont là une fois les paquets chargés', () => {
    for (const s of SUBJECTS) {
      for (const t of raw(`content/${s}/templates.yaml`).templates) {
        if (!(t.id in a.bucketOf)) continue;
        const loaded = templates.find((x) => x.id === t.id) as Record<string, unknown>;
        for (const k of ['items', 'sort', 'classify', 'match']) if (k in t) expect(loaded[k], `${t.id}.${k}`).toEqual(t[k]);
      }
    }
    for (const [lang, files] of [['fr', ['content/i18n/fr.yaml', ...SUBJECTS.map((s: string) => `content/${s}/fr.yaml`)]], ['en', ['content/i18n/en.yaml', 'content/english/en.yaml']]] as const) {
      for (const f of files) {
        let data;
        try {
          data = raw(f);
        } catch {
          continue;
        }
        for (const [k, v] of Object.entries(data.strings as Record<string, string>)) expect((locales as Record<string, Record<string, string>>)[lang][k], `${lang}:${k}`).toBe(v);
      }
    }
  });

  it('l’application elle-même ne contient plus les questions (retirées du YAML livré)', () => {
    const id = Object.keys(a.bucketOf)[0];
    const stripped = strip('content/french/templates.yaml', { templates: [{ id, conceptId: 'x', hints: 2, items: [{ id: 'q', options: ['a', 'b'] }] }] });
    expect(stripped.templates[0].items).toBeUndefined();
    const owned = Object.keys((Object.values(a.buckets)[0] as { fr: Record<string, string> }).fr)[0];
    expect(strip('content/french/fr.yaml', { strings: { [owned]: 'x', 'p.title': 'y' } }).strings).toEqual({ 'p.title': 'y' });
  });

  it('retrouve les paquets d’un modèle ou d’une classe', async () => {
    const id = Object.keys(a.bucketOf).find((k) => a.bucketOf[k] === 'french.CP')!;
    expect(bucketsFor([id, 'toddler-count'])).toEqual(['french.CP']);
    expect(bucketsOfGrade('CP', ['french'])).toContain('french.CP');
    await ensureTemplates([id]);
    expect(isLoaded('french.CP')).toBe(true);
  });

  it('la famille de réponse est connue avant le téléchargement', () => {
    const sort = Object.keys(a.kinds).find((k) => a.kinds[k] === 'sort')!;
    expect(interactionOf(sort)).toBe('sort');
  });
});

import { generate, exerciseKey, stubKey } from '../src/modules';
describe('identité d’une question sans paquet', () => {
  it('stubKey donne la même clé que le modèle chargé, pour chaque famille', () => {
    const a = analyze();
    for (const id of Object.keys(a.bucketOf)) {
      const t = templates.find((x) => x.id === id)!;
      for (let seed = 1; seed <= 6; seed++) {
        const ex = generate(t as never, 1, seed, '1');
        expect(`${id}:${stubKey(id, ex.params as Record<string, string | number>)}`, id).toBe(exerciseKey(ex));
      }
    }
  });
});
