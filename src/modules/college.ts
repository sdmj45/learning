import type { Params, Template } from './math-geometry/templates';
import type { Rng } from './math-geometry/rng';

/**
 * Exercices de collège (6e) : réponse saisie au clavier, sans unité (« units: [] »), ou en plusieurs étapes (« steps »).
 * Toute correction reste déterministe (solve).
 */
const n = (v: number | string) => Number(v);
const comma = (x: number) => String(x).replace('.', ',');

/** Réponse numérique seule : l'unité est dans l'énoncé. */
const numeric = (t: Omit<Template, 'units'>): Template => ({ ...t, units: [] });
/** Réponse en plusieurs étapes : les valeurs sont saisies dans l'ordre ; la réponse attendue est « v1,v2,… ». */
const stepped = (t: Omit<Template, 'solve'> & { values(p: Params): number[] }): Template => ({ ...t, solve: (p) => ({ choice: t.values(p).join(',') }) });

const FORMS = [
  (a: number, b: number, c: number) => ({ expr: `${a} + ${b} × ${c}`, v: a + b * c, trap: (a + b) * c }),
  (a: number, b: number, c: number) => ({ expr: `${a} × ${b} + ${c}`, v: a * b + c, trap: a * (b + c) }),
  (a: number, b: number, c: number) => ({ expr: `${a} × (${b} + ${c})`, v: a * (b + c), trap: a * b + c }),
  (a: number, b: number, c: number) => ({ expr: `(${a} + ${b}) × ${c}`, v: (a + b) * c, trap: a + b * c }),
  (a: number, b: number, c: number) => ({ expr: `${a * b + c} − ${a} × ${b}`, v: c, trap: (a * b + c - a) * b })
];
const OBJECTS = ['cahiers', 'stylos', 'gommes', 'règles', 'billes'];

export const templates: Record<string, Template> = {
  'col-priorites': numeric({
    sample: (r: Rng, _min, max) => {
      const hi = 6 + 2 * max;
      const form = r.int(0, FORMS.length - 1);
      const a = r.int(2, hi), b = r.int(2, hi), c = r.int(2, hi);
      return { a, b, c, form, expr: FORMS[form](a, b, c).expr };
    },
    key: (p) => String(p.expr),
    solve: (p) => ({ value: FORMS[n(p.form)](n(p.a), n(p.b), n(p.c)).v }),
    traps: (p) => [[FORMS[n(p.form)](n(p.a), n(p.b), n(p.c)).trap, 'confusion']]
  }),
  'col-decimaux': numeric({
    sample: (r, _min, max) => {
      const s = max >= 2 ? 100 : 10;
      const op = r.int(0, 1) ? '+' : '−';
      let xi = r.int(s + 1, 9 * s), yi = r.int(s / 10 + 1, 5 * s);
      if (op === '−' && xi <= yi) [xi, yi] = [yi + 1, xi];
      return { xi, yi, s, op, x: comma(xi / s), y: comma(yi / s) };
    },
    key: (p) => `${p.x}${p.op}${p.y}`,
    solve: (p) => ({ value: (p.op === '+' ? n(p.xi) + n(p.yi) : n(p.xi) - n(p.yi)) / n(p.s) }),
    traps: (p) => [[(n(p.xi) + n(p.yi)) / n(p.s) / 10, 'calculation']]
  }),
  'col-proportion': numeric({
    sample: (r) => {
      const u = r.int(2, 9), a = r.int(2, 5);
      return { a, b: a + r.int(2, 5), p: u * a, obj: r.pick(OBJECTS) };
    },
    key: (p) => `${p.obj}:${p.a}:${p.p}:${p.b}`,
    solve: (p) => ({ value: (n(p.p) / n(p.a)) * n(p.b) }),
    traps: (p) => [[n(p.p) + n(p.b) - n(p.a), 'confusion']]
  }),
  'col-fraction': numeric({
    sample: (r, _min, max) => {
      const b = r.pick([2, 3, 4, 5, 10]);
      const a = r.int(1, b - 1);
      return { a, b, n: b * r.int(2, 4 + 3 * max) };
    },
    key: (p) => `${p.a}/${p.b}:${p.n}`,
    solve: (p) => ({ value: (n(p.n) / n(p.b)) * n(p.a) }),
    traps: (p) => [[n(p.n) / n(p.b), 'incomplete']]
  }),
  'col-multiple': numeric({
    sample: (r) => ({ a: r.int(3, 9), n: r.int(20, 90) }),
    key: (p) => `${p.a}:${p.n}`,
    solve: (p) => ({ value: (Math.floor(n(p.n) / n(p.a)) + 1) * n(p.a) }),
    traps: (p) => [[Math.floor(n(p.n) / n(p.a)) * n(p.a), 'incomplete']]
  }),
  'col-angle': numeric({
    sample: (r) => {
      const a = r.int(25, 95);
      return { a, b: r.int(20, 170 - a - 15) };
    },
    key: (p) => `${p.a}:${p.b}`,
    solve: (p) => ({ value: 180 - n(p.a) - n(p.b) }),
    traps: (p) => [[90 - n(p.a) - n(p.b) > 0 ? 90 - n(p.a) - n(p.b) : 360 - n(p.a) - n(p.b), 'confusion']]
  }),
  'col-aire-triangle': numeric({
    sample: (r) => {
      const b = r.int(3, 14), h = r.int(3, 14);
      return { b, h: (b * h) % 2 ? h + 1 : h };
    },
    key: (p) => `${p.b}x${p.h}`,
    solve: (p) => ({ value: (n(p.b) * n(p.h)) / 2 }),
    traps: (p) => [[n(p.b) * n(p.h), 'incomplete'], [n(p.b) + n(p.h), 'confusion']]
  }),
  'col-division': stepped({
    sample: (r, _min, max) => {
      const b = r.int(3, 8 + max), q = r.int(5, 20 + 10 * max);
      const rest = r.int(1, b - 1);
      return { a: b * q + rest, b, q, r: rest };
    },
    key: (p) => `${p.a}:${p.b}`,
    values: (p) => [n(p.q), n(p.r)],
    steps: () => ['col.step.quotient', 'col.step.reste']
  }),
  'col-etapes': stepped({
    sample: (r, _min, max) => {
      const hi = 5 + 2 * max;
      const a = r.int(2, hi), b = r.int(2, hi), c = r.int(2, hi);
      return { a, b, c, d: r.int(1, a * (b + c) - 1) };
    },
    key: (p) => `${p.a}:${p.b}:${p.c}:${p.d}`,
    values: (p) => [n(p.b) + n(p.c), n(p.a) * (n(p.b) + n(p.c)), n(p.a) * (n(p.b) + n(p.c)) - n(p.d)],
    steps: (p) => [`(${p.b} + ${p.c}) =`, `${p.a} × ${n(p.b) + n(p.c)} =`, `${n(p.a) * (n(p.b) + n(p.c))} − ${p.d} =`]
  })
};
