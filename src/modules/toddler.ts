import type { Choice, Shape, Template } from './math-geometry/templates';
import { classifyAnswer, ENGLISH_PICTURES, mazeTemplate, puzzleTemplate, SCIENCE_PICTURES, scramble, sortAnswer, SPACE_PICTURES, WORLD_PICTURES } from './drag';
import type { Rng } from './math-geometry/rng';

/** Mélange pour qu'on ne tombe ni sur l'ordre croissant ni sur l'ordre décroissant (la consigne peut demander l'un ou l'autre). */
function jumble(r: Rng, asc: string[]): string[] {
  for (let i = 0; i < 20; i++) {
    const out = scramble(r, asc);
    if (out.join() !== [...asc].reverse().join()) return out;
  }
  return [asc[1], asc[0], ...asc.slice(2)];
}

/**
 * Modèles pour les tout-petits : presque sans texte (la consigne est lue à voix haute),
 * grands boutons, images. Toute correction reste déterministe (solve).
 */
const ITEMS = ['🍎', '🐟', '⚽', '🎈', '🚗', '🌸', '⭐', '🐥'];
const SHAPES: Shape[] = ['circle', 'square', 'triangle', 'star', 'heart', 'hexagon'];
const COLORS = ['#d1495b', '#2e86ab', '#e9a820', '#4f9d69'];
/** Objets dont l'émoji a la même couleur sur toutes les plateformes (🚗 🎈 varient selon l'appareil : à éviter). */
const COLOR_OBJECTS: Record<string, { pic: string; color: string }> = {
  apple: { pic: '🍎', color: '#e63946' },
  banana: { pic: '🍌', color: '#ffd24d' },
  frog: { pic: '🐸', color: '#3fa34d' },
  whale: { pic: '🐳', color: '#2f7de1' }
};
const n = (v: number | string) => Number(v);

/** La bonne valeur et deux voisines strictement positives. */
const numbers = (v: number): Choice[] => (v === 1 ? [1, 2, 3] : [v - 1, v, v + 1]).map((x) => ({ id: String(x), label: String(x) }));

const G = '/games';
/** Cartes du mémo : 12 images d'argile. */
const MEMORY_IDS = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0'));
/** Jeu des différences : six scènes, trois différences chacune (x, y, rayon dans l'image de 1024 × 768). */
const DIFF_SCENES: Record<string, [number, number, number][]> = {
  '01': [[110, 512, 98], [862, 117, 116], [255, 314, 58]],
  '02': [[899, 633, 86], [865, 223, 66], [218, 700, 58]],
  '03': [[132, 347, 139], [164, 119, 64], [182, 637, 80]],
  '04': [[145, 107, 77], [701, 434, 124], [118, 418, 35]],
  '05': [[399, 436, 81], [826, 323, 95], [846, 648, 128]],
  '06': [[162, 104, 103], [176, 578, 92], [502, 678, 140]]
};
const TOKENS = ['circle-red', 'square-blue', 'triangle-yellow', 'star-green', 'heart', 'moon', 'leaf', 'drop'];
const token = (id: string) => `${G}/token-${id}.webp`;
export const GAME_PUZZLES = Array.from({ length: 6 }, (_, i) => `${G}/puzzle-0${i + 1}.webp`);
export const GAME_SHADOWS = Array.from({ length: 12 }, (_, i) => `${G}/shadow-${String(i + 1).padStart(2, '0')}.webp`);
/** Motifs de la suite logique : la lettre est la pièce, la suite se répète. */
const PATTERNS = ['AB', 'AAB', 'ABB', 'ABC'];

export const templates: Record<string, Template> = {
  // Mémo : retourner deux cartes à la fois, retrouver toutes les paires. Rien n'est « faux » : on réussit en finissant.
  'toddler-memory': {
    interaction: 'memory',
    sample: (r, min, max) => {
      const pairs = Math.min(6, Math.max(3, max));
      void min;
      const ids = r.shuffle(MEMORY_IDS).slice(0, pairs);
      return { cards: r.shuffle([...ids, ...ids]).join(',') };
    },
    solve: () => ({ choice: 'done' }),
    key: (p) => [...new Set(String(p.cards).split(','))].sort().join('-'),
    memory: (p) => ({ cards: String(p.cards).split(',').map((id) => `${G}/memory-${id}.webp`), back: `${G}/memory-back.webp` })
  },
  // Trois différences à trouver entre deux images.
  'toddler-diff': {
    interaction: 'diff',
    sample: (r) => ({ scene: r.pick(Object.keys(DIFF_SCENES)) }),
    solve: () => ({ choice: 'done' }),
    key: (p) => String(p.scene),
    diff: (p) => ({ a: `${G}/diff-${p.scene}-a.webp`, b: `${G}/diff-${p.scene}-b.webp`, width: 1024, height: 768, spots: DIFF_SCENES[String(p.scene)] })
  },
  // Suite logique : on touche la pièce qui continue le motif.
  'toddler-pattern': {
    sample: (r, min, max) => {
      const kinds = max <= 1 ? ['AB'] : max === 2 ? ['AB', 'AAB', 'ABB'] : PATTERNS;
      void min;
      const kind = r.pick(kinds);
      const parts = r.shuffle(TOKENS).slice(0, new Set(kind).size);
      const unit = [...kind].map((c) => parts[c.charCodeAt(0) - 65]);
      const len = kind.length * 2 + (kind.length === 2 ? 1 : 2) > 7 ? 7 : kind.length * 2 + (kind.length === 2 ? 1 : 2);
      const seq = Array.from({ length: len }, (_, i) => unit[i % unit.length]);
      const answer = unit[len % unit.length];
      const others = r.shuffle(TOKENS.filter((t) => t !== answer)).slice(0, 2);
      return { seq: seq.join(','), answer, options: r.shuffle([answer, ...others]).join(',') };
    },
    solve: (p) => ({ choice: String(p.answer) }),
    key: (p) => `${p.seq}`,
    row: (p) => String(p.seq).split(',').map(token),
    choices: (p) => String(p.options).split(',').map((id) => ({ id, pic: token(id) }))
  },
  'toddler-maze-img': mazeTemplate('q.toddler-maze-img', [`${G}/maze-duck.webp`, `${G}/maze-goal.webp`], ['grass', 'sand', 'snow'].map((t) => `${G}/maze-bg-${t}.webp`)),
  'toddler-puzzle-img': puzzleTemplate('q.toddler-puzzle-img', GAME_PUZZLES),

  // Additionner : deux groupes d'images, on touche le total.
  'toddler-add': {
    sample: (r, min, max) => {
      const sum = r.int(min, max);
      const a = r.int(1, sum - 1);
      return { a, b: sum - a, item: r.pick(ITEMS) };
    },
    key: (p) => `${p.a}+${p.b}${p.item}`,
    solve: (p) => ({ choice: String(n(p.a) + n(p.b)) }),
    pic: (p) => `${String(p.item).repeat(n(p.a))} ➕ ${String(p.item).repeat(n(p.b))}`,
    choices: (p) => numbers(n(p.a) + n(p.b))
  },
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
  // Couleurs : on touche le rond de la couleur de l'objet montré.
  'toddler-color': {
    sample: (r) => {
      const ids = Object.keys(COLOR_OBJECTS);
      const target = r.pick(ids);
      const options = r.shuffle([target, ...r.shuffle(ids.filter((i) => i !== target)).slice(0, 2)]);
      return { obj: target, options: options.join(',') };
    },
    solve: (p) => ({ choice: String(p.obj) }),
    key: (p) => String(p.obj),
    promptKey: (p) => `q.toddler-color.${p.obj}`,
    pic: (p) => COLOR_OBJECTS[String(p.obj)].pic,
    choices: (p) =>
      String(p.options)
        .split(',')
        .map((o) => ({ id: o, shape: 'circle' as Shape, color: COLOR_OBJECTS[o].color }))
  },
  // Associer : on glisse la forme identique dans la case. Même couleur partout : seule la forme compte.
  'toddler-match': {
    interaction: 'drag',
    // Le nombre de formes proposées grandit avec le niveau (3 au départ, 6 au plus).
    sample: (r, min, max) => {
      const options = r.shuffle(SHAPES).slice(0, Math.min(SHAPES.length, Math.max(min, max - 1)));
      return { target: r.pick(options), options: options.join(','), color: r.pick(COLORS) };
    },
    solve: (p) => ({ choice: String(p.target) }),
    key: (p) => String(p.target),
    target: (p) => ({ id: 'target', shape: p.target as Shape, color: String(p.color) }),
    choices: (p) =>
      String(p.options)
        .split(',')
        .map((s) => ({ id: s, shape: s as Shape, color: String(p.color) }))
  },
  // Dans l'ordre : trois nombres à ranger du plus petit au plus grand (ou l'inverse).
  'toddler-order': {
    interaction: 'sort',
    sample: (r, min, max) => {
      const top = Math.max(5, max);
      const values = r.shuffle(Array.from({ length: top }, (_, i) => i + 1)).slice(0, Math.max(3, Math.min(4, min)));
      const asc = [...values].sort((a, b) => a - b);
      return { nums: jumble(r, asc.map(String)).join(','), mode: r.pick(['asc', 'desc']) };
    },
    solve: (p) => {
      const asc = String(p.nums).split(',').map(Number).sort((a, b) => a - b);
      return { choice: sortAnswer((p.mode === 'asc' ? asc : [...asc].reverse()).map(String)) };
    },
    key: (p) => `${[...String(p.nums).split(',')].sort().join('-')}${p.mode}`,
    promptKey: (p) => `q.toddler-order.${p.mode}`,
    cards: (p) => String(p.nums).split(',').map((v) => ({ id: v, label: v }))
  },
  // Du plus petit groupe au plus grand : on range des tas de pommes.
  'toddler-size-order': {
    interaction: 'sort',
    sample: (r, min, max) => {
      const values = r.shuffle(Array.from({ length: Math.max(4, max) }, (_, i) => i + 1)).slice(0, 3);
      return { nums: jumble(r, [...values].sort((a, b) => a - b).map(String)).join(','), mode: r.pick(['asc', 'desc']) };
    },
    solve: (p) => {
      const asc = String(p.nums).split(',').map(Number).sort((a, b) => a - b);
      return { choice: sortAnswer((p.mode === 'asc' ? asc : [...asc].reverse()).map(String)) };
    },
    key: (p) => `${[...String(p.nums).split(',')].sort().join('-')}${p.mode}`,
    promptKey: (p) => `q.toddler-size-order.${p.mode}`,
    cards: (p) => String(p.nums).split(',').map((v) => ({ id: v, apples: Number(v) }))
  },
  // Ranger les formes : deux paniers, chacun marqué d'une forme ; chaque forme rejoint son panier.
  'toddler-sort-shapes': {
    interaction: 'classify',
    sample: (r, min, max) => {
      const [a, b] = r.shuffle(SHAPES).slice(0, 2);
      const total = Math.min(5, Math.max(3, max));
      const kinds = Array.from({ length: total }, (_, i) => (i === 0 ? a : i === 1 ? b : r.pick([a, b])));
      return { bins: `${a},${b}`, cards: r.shuffle(kinds).join(','), color: r.pick(COLORS) };
    },
    solve: (p) => ({ choice: classifyAnswer(String(p.cards).split(',').map((s, i) => [String(i), s])) }),
    key: (p) => `${p.bins}:${p.cards}`,
    cards: (p) => String(p.cards).split(',').map((s, i) => ({ id: String(i), shape: s as Shape, color: String(p.color) })),
    bins: (p) => String(p.bins).split(',').map((s) => ({ id: s, shape: s as Shape, color: '#9aa7b5' }))
  },
  // Ranger les couleurs : deux paniers de couleur, des formes de ces couleurs.
  'toddler-sort-colors': {
    interaction: 'classify',
    sample: (r, min, max) => {
      const [a, b] = r.shuffle(COLORS).slice(0, 2);
      const total = Math.min(5, Math.max(3, max));
      const kinds = Array.from({ length: total }, (_, i) => (i === 0 ? a : i === 1 ? b : r.pick([a, b])));
      return { bins: `${a},${b}`, cards: r.shuffle(kinds).join(','), shapes: r.shuffle(SHAPES).slice(0, total).join(',') };
    },
    solve: (p) => ({ choice: classifyAnswer(String(p.cards).split(',').map((c, i) => [String(i), c])) }),
    key: (p) => `${p.bins}:${p.cards}:${p.shapes}`,
    cards: (p) => {
      const colors = String(p.cards).split(',');
      return String(p.shapes).split(',').map((s, i) => ({ id: String(i), shape: s as Shape, color: colors[i] }));
    },
    bins: (p) => String(p.bins).split(',').map((c) => ({ id: c, shape: 'circle' as Shape, color: c }))
  },
  'toddler-maze': mazeTemplate('q.toddler-maze'),
  'toddler-puzzle': puzzleTemplate('q.toddler-puzzle'),
  'sc-maze': mazeTemplate('q.sc-maze', ['🐝', '🌻']),
  'sc-puzzle': puzzleTemplate('q.sc-puzzle', SCIENCE_PICTURES),
  'en-maze': mazeTemplate('q.en-maze', ['🐶', '🦴']),
  'en-puzzle': puzzleTemplate('q.en-puzzle', ENGLISH_PICTURES),
  // 8-12 ans : grands labyrinthes (5×5 à 8×8) et puzzles de 6 à 12 morceaux.
  'logic-maze': mazeTemplate('q.logic-maze', ['🧭', '🏆']),
  'logic-puzzle': puzzleTemplate('q.logic-puzzle', WORLD_PICTURES),
  'sc-maze-cm': mazeTemplate('q.sc-maze-cm', ['🚀', '🪐']),
  'sc-puzzle-cm': puzzleTemplate('q.sc-puzzle-cm', SPACE_PICTURES),
  'en-maze-cm': mazeTemplate('q.en-maze-cm', ['🧑‍🎓', '📚']),
  'en-puzzle-cm': puzzleTemplate('q.en-puzzle-cm', WORLD_PICTURES)
};
