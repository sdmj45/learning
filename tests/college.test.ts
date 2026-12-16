import { describe, expect, it } from 'vitest';
import { templates } from '../src/lib/content';
import { generate, validate, view } from '../src/modules';
import { templates as college } from '../src/modules/college';

describe('exercices de collège', () => {
  it.each(Object.keys(college))('%s : réponse juste acceptée, pièges refusés, sans unité', (id) => {
    const config = templates.find((t) => t.id === id)!;
    for (let difficulty = 1; difficulty <= 4; difficulty++) {
      for (let seed = 0; seed < 200; seed++) {
        const ex = generate(config, difficulty, seed, 't');
        const s = college[id].solve(ex.params);
        const v = view(ex);
        if ('choice' in s) {
          expect(v.steps!.length).toBe(s.choice.split(',').length);
          expect(validate(ex, s.choice).correct).toBe(true);
          expect(validate(ex, s.choice.split(',').reverse().join(',') === s.choice ? '9999,9999' : s.choice.split(',').reverse().join(',')).correct).toBe(false);
        } else {
          expect(v.units).toEqual([]);
          expect(s.value).toBeGreaterThan(0);
          expect(validate(ex, String(s.value).replace('.', ',')).correct).toBe(true);
          for (const [x] of college[id].traps?.(ex.params) ?? []) if (x !== s.value) expect(validate(ex, String(x)).correct).toBe(false);
        }
      }
    }
  });
  it('la division euclidienne est cohérente', () => {
    const ex = generate(templates.find((t) => t.id === 'col-division')!, 2, 7, 't');
    const { a, b, q, r } = ex.params as Record<string, number>;
    expect(a).toBe(b * q + r);
    expect(r).toBeLessThan(b);
  });
});
