import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import yaml from 'yaml';
import { locales } from '../src/lib/i18n';

const phrases = yaml.parse(readFileSync('content-gen/voice/phrases.yaml', 'utf8')) as Record<string, { fr: string; zh: string }>;
const fill = (s: string) => s.replaceAll('{pet}', 'Couyaya');

describe('phrases enregistrées de la mascotte', () => {
  it('le texte enregistré est celui de l\'application (avec le nom Couyaya)', () => {
    for (const [id, t] of Object.entries(phrases)) {
      expect(fill(locales.fr[id]), `fr ${id}`).toBe(t.fr);
      expect(fill(locales.zh[id]), `zh ${id}`).toBe(t.zh);
    }
  });
  it('les encouragements sont variés', () => {
    expect(Object.keys(phrases).filter((k) => k.startsWith('pet.praise.')).length).toBeGreaterThanOrEqual(10);
  });
});
