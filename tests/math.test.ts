import { describe, expect, it } from 'vitest';
import { templates } from '../src/lib/content';
import { generate, parseNumber, validate, view } from '../src/modules';
import { templates as geometry } from '../src/modules/math-geometry/templates';
import { templates as toddler } from '../src/modules/toddler';

const impl = { ...geometry, ...toddler };

describe('générateurs et validateurs', () => {
  // Les questions à glisser-déposer (cartes, pas de choix) sont testées dans drag.test.ts.
  it.each(templates.filter((t) => !t.items && !t.sort && !t.classify && !t.match && !/^(col-|toddler-(order|size-order|sort-|maze|puzzle|memory|diff)|(sc|en)-(maze|puzzle)|logic-(maze|puzzle)|(sc|en)-(maze|puzzle)-cm)/.test(t.id)))('$id : exercices valides à tous les niveaux', (config) => {
    for (let difficulty = 1; difficulty <= 6; difficulty++) {
      for (let seed = 0; seed < 300; seed++) {
        const ex = generate(config, difficulty, seed, 'test');
        expect(generate(config, difficulty, seed, 'test')).toEqual(ex);
        const solution = impl[config.id].solve(ex.params);
        const v = view(ex);
        if ('choice' in solution) {
          const ids = v.choices!.map((c) => c.id);
          expect(new Set(ids).size).toBe(ids.length);
          expect(ids).toContain(solution.choice);
          expect(validate(ex, solution.choice).correct).toBe(true);
          expect(validate(ex, ids.find((i) => i !== solution.choice)!).correct).toBe(false);
        } else {
          expect(Number.isInteger(solution.value) && solution.value > 0).toBe(true);
          expect(validate(ex, String(solution.value), solution.unit).correct).toBe(true);
          for (const [value] of impl[config.id].traps?.(ex.params) ?? []) {
            if (value !== solution.value) expect(validate(ex, String(value), solution.unit).correct).toBe(false);
          }
        }
      }
    }
  });

  it('les additions des plus jeunes ne dépassent jamais 10', () => {
    for (const config of templates.filter((t) => t.id.startsWith('add-'))) {
      for (let seed = 0; seed < 500; seed++) {
        const { a, b } = generate(config, 3, seed, 't').params as { a: number; b: number };
        expect(a).toBeGreaterThan(0);
        expect(b).toBeGreaterThan(0);
        expect(a + b).toBeLessThanOrEqual(10);
      }
    }
  });

  it('calcule et classe les erreurs sur un rectangle', () => {
    const ex = { templateId: 'rect-perimeter', seed: 0, contentVersion: 't', params: { w: 7, h: 3, u: 'cm' } };
    expect(validate(ex, '20', 'cm')).toEqual({ correct: true, errorType: null });
    expect(validate(ex, '20', 'cm²').errorType).toBe('unit');
    expect(validate(ex, '21', 'cm').errorType).toBe('confusion');
    expect(validate(ex, '10', 'cm').errorType).toBe('incomplete');
    expect(validate(ex, '19', 'cm').errorType).toBe('calculation');
    expect(validate(ex, '99', 'cm').errorType).toBe('other');
  });

  it('compare deux rectangles de même périmètre', () => {
    const ex = { templateId: 'compare-area', seed: 0, contentVersion: 't', params: { s: 10, a: 5, b: 2 } };
    expect(validate(ex, 'a').correct).toBe(true);
  });

  it('lit la virgule décimale et refuse le reste', () => {
    expect(parseNumber(' 2,5 ')).toBe(2.5);
    expect(parseNumber('')).toBeNaN();
    expect(parseNumber('1e3')).toBeNaN();
  });
});
