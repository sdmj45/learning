import { describe, expect, it } from 'vitest';
import { templates } from '../src/lib/content';
import { t } from '../src/lib/i18n';
import { generate, solutionVars } from '../src/modules';

const withSteps = templates.filter((c) => c.steps);

describe('solution pas à pas', () => {
  it('couvre les modèles de géométrie', () => {
    expect(withSteps.length).toBe(9);
  });
  it('chaque étape se rédige sans variable manquante, et la dernière donne la bonne réponse', () => {
    for (const c of withSteps) {
      for (let seed = 0; seed < 30; seed++) {
        const ex = generate(c, 3, seed, 'test');
        const vars = solutionVars(ex);
        const texts = Array.from({ length: c.steps! }, (_, i) => t(`solution.${c.id}.${i + 1}`, vars));
        for (const text of texts) expect(text).not.toMatch(/\{\w+\}/);
        expect(texts.at(-1)).toContain(String(vars.ans));
      }
    }
  });
  it('les calculs intermédiaires sont corrects (aire composée)', () => {
    const ex = { templateId: 'composite-area', seed: 0, params: { w: 6, h: 5, cutW: 2, cutH: 1 }, contentVersion: 't' };
    expect(solutionVars(ex)).toMatchObject({ big: 30, cut: 2, ans: '28 cm²' });
  });
});

describe('énoncés thématiques', () => {
  it('chaque variante de thème a ses variables et les mêmes que l’énoncé neutre', async () => {
    const { locales, themedKey } = await import('../src/lib/i18n');
    const vars = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join();
    const themed = Object.keys(locales.fr).filter((k) => /^q\..+\.(football|animals|space)$/.test(k));
    expect(themed.length).toBeGreaterThanOrEqual(12);
    for (const key of themed) expect(vars(locales.fr[key])).toBe(vars(locales.fr[key.replace(/\.\w+$/, '')]));
    expect(themedKey('q.rect-area', 'space')).toBe('q.rect-area.space');
    expect(themedKey('q.grid-area', 'space')).toBe('q.grid-area');
    expect(themedKey('q.rect-area', undefined)).toBe('q.rect-area');
  });
});
