import type { Choice, Shape, Template } from './math-geometry/templates';

/**
 * Modèles pour les tout-petits : presque sans texte (la consigne est lue à voix haute),
 * grands boutons, images. Toute correction reste déterministe (solve).
 */
const ITEMS = ['🍎', '🍓', '🍌', '🐟', '⭐', '🎈', '🚗', '🐥'];
const SHAPES: Shape[] = ['circle', 'square', 'triangle', 'star', 'heart', 'hexagon'];
const COLORS = ['#d1495b', '#2e86ab', '#e9a820', '#4f9d69'];
const n = (v: number | string) => Number(v);

/** La bonne valeur et deux voisines strictement positives. */
const numbers = (v: number): Choice[] => (v === 1 ? [1, 2, 3] : [v - 1, v, v + 1]).map((x) => ({ id: String(x), label: String(x) }));

export const templates: Record<string, Template> = {
  // Compter : les images s'affichent, on touche le bon nombre.
  'toddler-count': {
    sample: (r, min, max) => ({ count: r.int(min, max), item: r.pick(ITEMS) }),
    key: (p) => `${p.count}${p.item}`,
    solve: (p) => ({ choice: String(p.count) }),
    pic: (p) => String(p.item).repeat(n(p.count)),
    choices: (p) => numbers(n(p.count))
  },
  // Comparer : « le plus » ou « le moins », deux groupes toujours différents.
  'toddler-compare': {
    sample: (r, min, max) => {
      const [a, b] = r.shuffle(Array.from({ length: max - min + 1 }, (_, i) => min + i));
      return { a, b, mode: r.pick(['more', 'less']) };
    },
    solve: (p) => ({ choice: (n(p.a) > n(p.b)) === (p.mode === 'more') ? 'a' : 'b' }),
    promptKey: (p) => `q.toddler-compare.${p.mode}`,
    key: (p) => `${[n(p.a), n(p.b)].sort().join('-')}${p.mode}`,
    choices: (p) => [
      { id: 'a', apples: n(p.a) },
      { id: 'b', apples: n(p.b) }
    ]
  },
  // Associer : on glisse la forme identique dans la case. Même couleur partout : seule la forme compte.
  'toddler-match': {
    interaction: 'drag',
    sample: (r, count) => {
      const options = r.shuffle(SHAPES).slice(0, count);
      return { target: r.pick(options), options: options.join(','), color: r.pick(COLORS) };
    },
    solve: (p) => ({ choice: String(p.target) }),
    key: (p) => String(p.target),
    target: (p) => ({ id: 'target', shape: p.target as Shape, color: String(p.color) }),
    choices: (p) =>
      String(p.options)
        .split(',')
        .map((s) => ({ id: s, shape: s as Shape, color: String(p.color) }))
  }
};
