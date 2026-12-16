import type { ErrorType, Unit } from '../../engine/types';
import type { Rng } from './rng';

export type Params = Record<string, number | string>;
export type Shape = 'circle' | 'square' | 'triangle' | 'rectangle' | 'star' | 'heart' | 'hexagon';
export type Figure =
  | { kind: 'grid'; w: number; h: number; cutW: number; cutH: number }
  | { kind: 'triangle'; a: number; b: number; c: number }
  | { kind: 'rect'; w: number; h: number; labelW: string; labelH: string; cutW?: number; cutH?: number };
export interface Choice {
  id: string;
  shape?: Shape;
  color?: string;
  apples?: number;
  rect?: { w: number; h: number };
  label?: string;
  /** Image (émoji) affichée sur une carte à glisser. */
  pic?: string;
  /** Affiche l'image en silhouette noire (jeu des ombres). */
  shadow?: boolean;
  /** Morceau de puzzle : l'image `pic` découpée en `cols` × `rows`, on montre la case `index`. */
  tile?: { pic: string; cols: number; rows: number; index: number };
}

/** Labyrinthe en grille : `open[i]` vaut 1 (passage vers la droite) + 2 (passage vers le bas). Départ = case 0, arrivée = dernière case. */
export interface MazeSpec {
  cols: number;
  rows: number;
  open: number[];
  /** Émoji du départ et de l'arrivée ; 🐭 et 🧀 par défaut. */
  icons?: [string, string];
  /** Image de fond (chemin sous /games/). */
  bg?: string;
}
export type Solution = { value: number; unit?: Unit } | { choice: string };

export interface Template {
  sample(r: Rng, min: number, max: number): Params;
  /** Seule autorité sur la bonne réponse. */
  solve(p: Params): Solution;
  /** Réponses fausses caractéristiques, pour classer l'erreur. */
  traps?(p: Params): [number, ErrorType][];
  promptKey?(p: Params): string;
  figure?(p: Params): Figure;
  apples?(p: Params): number;
  pic?(p: Params): string | undefined;
  foreign?(p: Params): string | undefined;
  /** Texte lu à voix haute après la consigne (dictée) ; jamais affiché. */
  say?(p: Params): string | undefined;
  /** Écoute seule : ni le mot étranger ni le texte lu ne sont écrits à l'écran. */
  listen?(p: Params): boolean;
  choices?(p: Params): Choice[];
  /** Réponse en plusieurs étapes : une case numérique par ligne ; la réponse est « v1,v2,… ». */
  steps?(p: Params): string[];
  /** Saisie libre d'une unité exigée. */
  units?: Unit[];
  /** Façon de répondre : toucher (défaut), glisser le bon choix sur la cible, remettre des cartes dans l'ordre (« sort ») les ranger dans des paniers (« classify ») ou les associer une à une (« match »). */
  interaction?: 'tap' | 'drag' | 'sort' | 'classify' | 'match' | 'maze' | 'memory' | 'diff';
  /** Cartes à déplacer (« sort » et « classify »). La réponse de « sort » est la suite des identifiants dans l'ordre ; celle de « classify » et « match » est `id:panier` pour chaque carte, dans l'ordre d'affichage (un seul par panier pour « match »). */
  cards?(p: Params): Choice[];
  /** Paniers de rangement (« classify », « match ») ; l'identifiant du panier est celui qui figure dans la réponse. */
  bins?(p: Params): Choice[];
  /** Labyrinthe (« maze ») ; la réponse est la suite des cases, de 0 à la dernière, séparées par des virgules. */
  maze?(p: Params): MazeSpec;
  /** Mémo (« memory ») : images des cartes dans l'ordre du tirage (chaque image deux fois) et dos des cartes. La réponse est « done » une fois toutes les paires trouvées. */
  memory?(p: Params): { cards: string[]; back: string };
  /** Jeu des différences (« diff ») : les deux images et les zones à trouver (x, y, rayon dans l'image d'origine). La réponse est « done » une fois toutes trouvées. */
  diff?(p: Params): { a: string; b: string; width: number; height: number; spots: [number, number, number][] };
  /** Suite d'images affichée avant un point d'interrogation (suites logiques). */
  row?(p: Params): string[];
  /** Cible sur laquelle on glisse la réponse (interaction « drag »). */
  target?(p: Params): Choice;
  /** Valeurs intermédiaires de la solution rédigée (clés `solution.<id>.<n>`). */
  work?(p: Params): Params;
  /** Ce qui fait qu'un enfant perçoit deux exercices comme « le même ». */
  key?(p: Params): string;
}

const SHAPES: Shape[] = ['circle', 'square', 'triangle', 'rectangle', 'star', 'heart', 'hexagon'];
const COLORS = ['#d1495b', '#2e86ab', '#e9a820', '#4f9d69'];
const LENGTH: Unit[] = ['cm', 'cm²', 'm', 'm²'];
const n = (v: number | string) => Number(v);
const list = (v: number | string) => String(v).split(',');

const rectParams = (r: Rng, min: number, max: number) => {
  const h = r.int(min, max - 1);
  return { w: r.int(h + 1, max), h };
};
const rectFigure = (w: number, h: number, u: string): Figure => ({ kind: 'rect', w, h, labelW: `${w} ${u}`, labelH: `${h} ${u}` });
const rectPerimeter = (w: number, h: number): [number, ErrorType][] => [
  [w + h, 'incomplete'],
  [w * h, 'confusion'],
  [2 * w + h, 'incomplete'],
  [w + 2 * h, 'incomplete']
];
const rectArea = (w: number, h: number): [number, ErrorType][] => [
  [2 * (w + h), 'confusion'],
  [w + h, 'confusion']
];
/** Choix numériques : la bonne valeur et deux voisines strictement positives. */
const counts = (v: number): Choice[] =>
  (v === 1 ? [1, 2, 3] : [v - 1, v, v + 1]).map((x) => ({ id: String(x), label: String(x) }));

const countTemplate: Template = {
  sample: (r, min, max) => ({ count: r.int(min, max) }),
  key: (p) => String(p.count),
  solve: (p) => ({ choice: String(p.count) }),
  apples: (p) => n(p.count),
  choices: (p) => counts(n(p.count))
};

const FRUITS = ['🍎', '🍓', '🍌', '🐟', '⭐', '🎈'];

/** Addition dont la somme reste dans les bornes du modèle. */
const addition = (pictures: boolean): Template => ({
  sample: (r, min, max) => {
    const sum = r.int(min, max);
    const a = r.int(1, sum - 1);
    return { a, b: sum - a, fruit: r.pick(FRUITS) };
  },
  solve: (p) => ({ choice: String(n(p.a) + n(p.b)) }),
  key: (p) => `${p.a}+${p.b}`,
  pic: pictures ? (p) => `${String(p.fruit).repeat(n(p.a))} + ${String(p.fruit).repeat(n(p.b))}` : (p) => `${p.a} + ${p.b}`,
  choices: (p) => counts(n(p.a) + n(p.b))
});

export const templates: Record<string, Template> = {
  'add-pictures': addition(true),
  'add-numbers': addition(false),
  'grid-perimeter': {
    work: (p) => ({ sum: n(p.w) + n(p.h) }),
    units: LENGTH,
    sample: rectParams,
    solve: (p) => ({ value: 2 * (n(p.w) + n(p.h)), unit: 'cm' }),
    traps: (p) => rectPerimeter(n(p.w), n(p.h)),
    figure: (p) => ({ kind: 'grid', w: n(p.w), h: n(p.h), cutW: 0, cutH: 0 })
  },
  'polygon-perimeter': {
    work: (p) => ({ sum: n(p.a) + n(p.b) }),
    units: LENGTH,
    sample: (r, min, max) => {
      const a = r.int(min + 1, max);
      const b = r.int(min + 1, max);
      // Inégalité triangulaire stricte.
      const c = r.int(Math.max(min, Math.abs(a - b) + 1), Math.min(max, a + b - 1));
      return { a, b, c };
    },
    solve: (p) => ({ value: n(p.a) + n(p.b) + n(p.c), unit: 'cm' }),
    traps: (p) => [
      [n(p.a) + n(p.b), 'incomplete'],
      [n(p.a) + n(p.c), 'incomplete'],
      [n(p.b) + n(p.c), 'incomplete']
    ],
    figure: (p) => ({ kind: 'triangle', a: n(p.a), b: n(p.b), c: n(p.c) })
  },
  'rect-perimeter': {
    work: (p) => ({ sum: n(p.w) + n(p.h) }),
    units: LENGTH,
    sample: (r, min, max) => ({ ...rectParams(r, min, max), u: r.pick(['cm', 'm']) }),
    solve: (p) => ({ value: 2 * (n(p.w) + n(p.h)), unit: p.u as Unit }),
    traps: (p) => rectPerimeter(n(p.w), n(p.h)),
    figure: (p) => rectFigure(n(p.w), n(p.h), String(p.u))
  },
  'grid-area': {
    units: LENGTH,
    sample: rectParams,
    solve: (p) => ({ value: n(p.w) * n(p.h), unit: 'cm²' }),
    traps: (p) => rectArea(n(p.w), n(p.h)),
    figure: (p) => ({ kind: 'grid', w: n(p.w), h: n(p.h), cutW: 0, cutH: 0 })
  },
  'rect-area': {
    units: LENGTH,
    sample: (r, min, max) => ({ ...rectParams(r, min, max), u: r.pick(['cm', 'm']) }),
    solve: (p) => ({ value: n(p.w) * n(p.h), unit: `${p.u}²` as Unit }),
    traps: (p) => rectArea(n(p.w), n(p.h)),
    figure: (p) => rectFigure(n(p.w), n(p.h), String(p.u))
  },
  'reverse-perimeter': {
    work: (p) => ({ half: n(p.p) / 2 }),
    units: LENGTH,
    sample: (r, min, max) => {
      const w = r.int(min, max);
      const h = r.int(min, max);
      return { w, p: 2 * (w + h) };
    },
    solve: (p) => ({ value: n(p.p) / 2 - n(p.w), unit: 'cm' }),
    traps: (p) => [
      [n(p.p) - n(p.w), 'incomplete'],
      [n(p.p) - 2 * n(p.w), 'incomplete'],
      [n(p.p) / 2, 'incomplete'],
      [n(p.w), 'reading']
    ],
    figure: (p) => ({ kind: 'rect', w: 6, h: 4, labelW: '?', labelH: `${p.w} cm` })
  },
  'reverse-area': {
    units: LENGTH,
    sample: (r, min, max) => {
      const w = r.int(min, max);
      return { w, a: w * r.int(min, max) };
    },
    solve: (p) => ({ value: n(p.a) / n(p.w), unit: 'cm' }),
    traps: (p) => [
      [n(p.a) - n(p.w), 'confusion'],
      [n(p.a) / 2 - n(p.w), 'confusion'],
      [n(p.w), 'reading']
    ],
    figure: (p) => ({ kind: 'rect', w: 6, h: 4, labelW: '?', labelH: `${p.w} cm` })
  },
  'composite-area': {
    work: (p) => ({ big: n(p.w) * n(p.h), cut: n(p.cutW) * n(p.cutH) }),
    units: LENGTH,
    sample: (r, min, max) => {
      const w = r.int(min, max);
      const h = r.int(min, max);
      return { w, h, cutW: r.int(1, w - 2), cutH: r.int(1, h - 2) };
    },
    solve: (p) => ({ value: n(p.w) * n(p.h) - n(p.cutW) * n(p.cutH), unit: 'cm²' }),
    traps: (p) => [
      [n(p.w) * n(p.h), 'incomplete'],
      [n(p.cutW) * n(p.cutH), 'reading'],
      [2 * (n(p.w) + n(p.h)), 'confusion']
    ],
    figure: (p) => ({
      kind: 'rect',
      w: n(p.w),
      h: n(p.h),
      cutW: n(p.cutW),
      cutH: n(p.cutH),
      labelW: `${p.w} cm`,
      labelH: `${p.h} cm`
    })
  },
  'compare-area': {
    work: (p) => ({ areaA: n(p.a) * (n(p.s) - n(p.a)), areaB: n(p.b) * (n(p.s) - n(p.b)), wa: n(p.s) - n(p.a), wb: n(p.s) - n(p.b) }),
    sample: (r, min, max) => {
      // Même demi-périmètre, formes différentes, donc aires différentes.
      const s = r.int(2 * min + 3, min + max + 2);
      const widths = Array.from({ length: Math.floor(s / 2) - min + 1 }, (_, i) => min + i);
      const [a, b] = r.shuffle(widths);
      return { s, a, b };
    },
    solve: (p) => ({ choice: n(p.a) * (n(p.s) - n(p.a)) > n(p.b) * (n(p.s) - n(p.b)) ? 'a' : 'b' }),
    choices: (p) =>
      (['a', 'b'] as const).map((id) => {
        const h = n(p[id]);
        const w = n(p.s) - h;
        return { id, rect: { w, h }, label: `${w} cm × ${h} cm` };
      })
  },
  'shape-name': {
    sample: (r, count) => {
      const options = r.shuffle(SHAPES).slice(0, count);
      return { target: r.pick(options), options: options.join(',') };
    },
    solve: (p) => ({ choice: String(p.target) }),
    promptKey: (p) => `q.shape-name.${p.target}`,
    key: (p) => String(p.target),
    choices: (p) => list(p.options).map((s) => ({ id: s, shape: s as Shape, color: COLORS[1] }))
  },
  count: countTemplate,
  'count-10': countTemplate,
  more: {
    sample: (r, min, max) => {
      const [a, b] = r.shuffle(Array.from({ length: max - min + 1 }, (_, i) => min + i));
      return { a, b };
    },
    solve: (p) => ({ choice: n(p.a) > n(p.b) ? 'a' : 'b' }),
    key: (p) => [n(p.a), n(p.b)].sort().join('-'),
    choices: (p) => [
      { id: 'a', apples: n(p.a) },
      { id: 'b', apples: n(p.b) }
    ]
  },
  'odd-shape': {
    key: (p) => `${p.base}-${p.odd}`,
    sample: (r, count) => {
      const [base, odd] = r.shuffle(SHAPES.filter((s) => s !== 'rectangle'));
      return { base, odd, at: r.int(0, count), size: count + 1, color: r.pick(COLORS) };
    },
    solve: (p) => ({ choice: String(p.at) }),
    choices: (p) =>
      Array.from({ length: n(p.size) }, (_, i) => ({
        id: String(i),
        shape: (i === n(p.at) ? p.odd : p.base) as Shape,
        color: String(p.color)
      }))
  },
  'odd-color': {
    key: (p) => `${p.base}-${p.odd}`,
    sample: (r, count) => {
      const [base, odd] = r.shuffle(COLORS);
      return { base, odd, at: r.int(0, count), size: count + 1, shape: r.pick(SHAPES) };
    },
    solve: (p) => ({ choice: String(p.at) }),
    choices: (p) =>
      Array.from({ length: n(p.size) }, (_, i) => ({
        id: String(i),
        shape: p.shape as Shape,
        color: String(i === n(p.at) ? p.odd : p.base)
      }))
  }
};
