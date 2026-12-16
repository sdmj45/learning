import type { Rng } from './math-geometry/rng';
import type { Choice, MazeSpec, Template } from './math-geometry/templates';

/**
 * Questions à glisser-déposer.
 * - « sort » : remettre des cartes dans l'ordre. Réponse = identifiants séparés par des virgules.
 * - « classify » : ranger chaque carte dans un panier. Réponse = `carte:panier`, dans l'ordre d'affichage des cartes.
 * La bonne réponse ne vient que de `solve` (déterministe) ; l'ordre d'affichage est mélangé par la graine.
 */

/** Une chaîne avec un émoji devient une image ; sinon c'est un texte (ou une clé de traduction). */
export const cardOf = (id: string, text: string): Choice => (text.startsWith('/games/') || text.startsWith('/zh/') || /\p{Extended_Pictographic}/u.test(text) ? { id, pic: text } : { id, label: text });

export const sortAnswer = (ids: string[]) => ids.join(',');
export const classifyAnswer = (pairs: [string, string][]) => pairs.map(([card, bin]) => `${card}:${bin}`).join(',');

/** Mélange jusqu'à obtenir un ordre différent de l'ordre correct (sinon la question serait déjà résolue). */
export function scramble(r: Rng, ids: string[]): string[] {
  if (ids.length < 2) return ids;
  let out = r.shuffle(ids);
  for (let i = 0; i < 8 && out.join() === ids.join(); i++) out = r.shuffle(ids);
  return out.join() === ids.join() ? [...ids.slice(1), ids[0]] : out;
}

export interface SortItem {
  id: string;
  q?: string;
  /** Les cartes dans le bon ordre. */
  cards: string[];
}

/** Remettre dans l'ordre : le contenu donne la suite correcte, l'affichage est mélangé. */
export function sortQuiz(templateId: string, items: SortItem[]): Template {
  const item = (p: Record<string, number | string>) => items.find((i) => i.id === p.item)!;
  const order = (p: Record<string, number | string>) => String(p.order).split(',');
  return {
    interaction: 'sort',
    sample: (r) => {
      const chosen = r.pick(items);
      return { item: chosen.id, order: scramble(r, chosen.cards.map((_, i) => String(i))).join(',') };
    },
    solve: (p) => ({ choice: sortAnswer(item(p).cards.map((_, i) => String(i))) }),
    key: (p) => String(p.item),
    promptKey: (p) => item(p).q ?? `q.${templateId}`,
    cards: (p) => order(p).map((i) => cardOf(i, item(p).cards[Number(i)]))
  };
}

export interface ClassifyItem {
  id: string;
  q?: string;
  /** Les paniers (image ou texte). */
  bins: string[];
  /** Les cartes possibles et le numéro de leur panier. */
  cards: [string, number][];
  /** Nombre de cartes posées par question (par défaut 4). */
  pick?: number;
}

/** Ranger dans des paniers : chaque panier reçoit au moins une carte, l'ordre est mélangé. */
export function classifyQuiz(templateId: string, items: ClassifyItem[]): Template {
  const item = (p: Record<string, number | string>) => items.find((i) => i.id === p.item)!;
  const picked = (p: Record<string, number | string>) => String(p.cards).split(',').map(Number);
  return {
    interaction: 'classify',
    sample: (r) => {
      const chosen = r.pick(items);
      const total = Math.min(chosen.pick ?? 4, chosen.cards.length);
      const byBin = chosen.bins.map((_, b) => r.shuffle(chosen.cards.map((c, i) => [c[1], i] as const).filter(([bin]) => bin === b).map(([, i]) => i)));
      // Une carte par panier d'abord, puis on complète avec le reste.
      const first = byBin.map((list) => list[0]).filter((i) => i !== undefined);
      const rest = r.shuffle(byBin.flatMap((list) => list.slice(1)));
      return { item: chosen.id, cards: r.shuffle([...first, ...rest.slice(0, Math.max(0, total - first.length))]).join(',') };
    },
    solve: (p) => ({ choice: classifyAnswer(picked(p).map((i) => [String(i), String(item(p).cards[i][1])])) }),
    key: (p) => `${p.item}:${picked(p).sort((a, b) => a - b).join('-')}`,
    promptKey: (p) => item(p).q ?? `q.${templateId}`,
    cards: (p) => picked(p).map((i) => cardOf(String(i), item(p).cards[i][0])),
    bins: (p) => item(p).bins.map((b, i) => cardOf(String(i), b))
  };
}

export interface MatchItem {
  id: string;
  q?: string;
  /** Paires [élément fixe, carte à glisser dessus] ; seules `pick` paires sont posées par question (par défaut 3). */
  pairs: [string, string][];
  pick?: number;
  /** Jeu des ombres : l'élément fixe s'affiche en silhouette. */
  shadow?: boolean;
}

/** Associer une à une : chaque carte va sur son partenaire (animal → nourriture, image → ombre…). */
export function matchQuiz(templateId: string, items: MatchItem[]): Template {
  const item = (p: Record<string, number | string>) => items.find((i) => i.id === p.item)!;
  const picked = (p: Record<string, number | string>) => String(p.pairs).split(',').map(Number);
  return {
    interaction: 'match',
    sample: (r) => {
      const chosen = r.pick(items);
      const idx = r.shuffle(chosen.pairs.map((_, i) => i)).slice(0, Math.min(chosen.pick ?? 3, chosen.pairs.length));
      return { item: chosen.id, pairs: idx.join(','), bins: r.shuffle(idx).join(',') };
    },
    solve: (p) => ({ choice: classifyAnswer(picked(p).map((i) => [String(i), String(i)])) }),
    key: (p) => `${p.item}:${picked(p).sort((a, b) => a - b).join('-')}`,
    promptKey: (p) => item(p).q ?? `q.${templateId}`,
    cards: (p) => picked(p).map((i) => cardOf(String(i), item(p).pairs[i][1])),
    bins: (p) => String(p.bins).split(',').map((i) => ({ ...cardOf(i, item(p).pairs[Number(i)][0]), shadow: item(p).shadow }))
  };
}

/** Labyrinthe parfait (un seul chemin entre deux cases) par parcours en profondeur, déterministe selon la graine. */
export function buildMaze(r: Rng, cols: number, rows: number): MazeSpec {
  const open = new Array<number>(cols * rows).fill(0);
  const seen = new Set<number>([0]);
  const stack = [0];
  while (stack.length) {
    const at = stack[stack.length - 1];
    const x = at % cols;
    const y = Math.floor(at / cols);
    const next = r
      .shuffle([
        x + 1 < cols ? ([at + 1, at, 1] as const) : undefined,
        x > 0 ? ([at - 1, at - 1, 1] as const) : undefined,
        y + 1 < rows ? ([at + cols, at, 2] as const) : undefined,
        y > 0 ? ([at - cols, at - cols, 2] as const) : undefined
      ])
      .find((n) => n && !seen.has(n[0]));
    if (!next) {
      stack.pop();
      continue;
    }
    open[next[1]] |= next[2];
    seen.add(next[0]);
    stack.push(next[0]);
  }
  return { cols, rows, open };
}

/** Cases voisines accessibles depuis `at`. */
export function mazeMoves(m: MazeSpec, at: number): number[] {
  const x = at % m.cols;
  const out: number[] = [];
  if (m.open[at] & 1) out.push(at + 1);
  if (m.open[at] & 2) out.push(at + m.cols);
  if (x > 0 && m.open[at - 1] & 1) out.push(at - 1);
  if (at >= m.cols && m.open[at - m.cols] & 2) out.push(at - m.cols);
  return out;
}

/** Le chemin le plus court de la case 0 à la dernière (unique dans un labyrinthe parfait). */
export function mazePath(m: MazeSpec): number[] {
  const goal = m.cols * m.rows - 1;
  const from = new Map<number, number>([[0, -1]]);
  const queue = [0];
  for (let i = 0; i < queue.length; i++)
    for (const n of mazeMoves(m, queue[i])) if (!from.has(n)) (from.set(n, queue[i]), queue.push(n));
  const path = [goal];
  while (path[0] !== 0) path.unshift(from.get(path[0])!);
  return path;
}

/** Labyrinthe : taille entre `min` et `max` cases de côté, parcours à tracer du doigt. */
export function mazeTemplate(promptKey: string, icons?: [string, string], backgrounds?: readonly string[]): Template {
  const spec = (p: Record<string, number | string>) => {
    const open = String(p.walls).split('').map(Number);
    return { cols: Number(p.cols), rows: Number(p.rows), open, icons, ...(p.bg ? { bg: String(p.bg) } : {}) };
  };
  return {
    interaction: 'maze',
    sample: (r, min, max) => {
      const cols = r.int(min, max);
      const rows = cols;
      return { cols, rows, walls: buildMaze(r, cols, rows).open.join(''), ...(backgrounds ? { bg: r.pick([...backgrounds]) } : {}) };
    },
    solve: (p) => ({ choice: mazePath(spec(p)).join(',') }),
    key: (p) => String(p.walls),
    promptKey: () => promptKey,
    maze: spec
  };
}

const PICTURES = [
  '🐶', '🐱', '🐘', '🦆', '🐰', '🐵', '🐻', '🐴', '🐷', '🐮', '🦁', '🐯', '🐼', '🦊', '🦋', '🐝', '🐞', '🐙', '🐳', '🐬', '🦒', '🐔', '🐧', '🦉',
  '🍎', '🍌', '🍓', '🍇', '🍊', '🍉', '🍍', '🥕', '🌻', '🌳', '🌸', '🏠', '🚗', '🚲', '🚂', '✈️', '🚀', '⛵', '🐟', '🐸', '🐢', '⭐', '🌈', '🎈'
];

/** Puzzle : une image coupée en morceaux à remettre à leur place. `cols` × `rows` selon la difficulté. */
export function puzzleTemplate(promptKey: string, pictures: readonly string[] = PICTURES): Template {
  return {
    interaction: 'match',
    sample: (r, min, max) => {
      // 4 morceaux (2×2), 6 (3×2), 9 (3×3) ou 12 (4×3) selon le maximum du niveau.
      const [cols, rows] = max <= 4 ? [2, 2] : max <= 6 ? [3, 2] : max <= 9 ? [3, 3] : [4, 3];
      const picture = r.pick(pictures);
      void min;
      return { pic: picture, cols, rows, order: scramble(r, Array.from({ length: cols * rows }, (_, i) => String(i))).join(',') };
    },
    solve: (p) => ({ choice: classifyAnswer(String(p.order).split(',').map((i) => [i, i])) }),
    key: (p) => `${p.pic}:${p.rows}:${p.order}`,
    promptKey: () => promptKey,
    cards: (p) => String(p.order).split(',').map((i) => ({ id: i, tile: { pic: String(p.pic), cols: Number(p.cols), rows: Number(p.rows), index: Number(i) } })),
    bins: (p) =>
      Array.from({ length: Number(p.cols) * Number(p.rows) }, (_, i) => ({ id: String(i), tile: { pic: String(p.pic), cols: Number(p.cols), rows: Number(p.rows), index: i }, shadow: true }))
  };
}

/** Images de puzzle par matière. */
export const SCIENCE_PICTURES = ['🐶', '🐱', '🐘', '🐰', '🐵', '🐻', '🐴', '🐷', '🐮', '🦁', '🐯', '🐼', '🦊', '🦋', '🐝', '🐞', '🐙', '🐳', '🐬', '🦒', '🐔', '🐧', '🦉', '🐟', '🐸', '🐢', '🌻', '🌳', '🌸', '🌈', '⭐'];
export const ENGLISH_PICTURES = ['🐶', '🐱', '🐦', '🐟', '🐮', '🐷', '🦆', '🐰', '🐴', '🐸', '🍎', '🍌', '🍇', '🍊', '🍓', '🍉', '🍐', '🍍'];

export const SPACE_PICTURES = ['🌍', '🌙', '☀️', '🪐', '🚀', '🌋', '🌈', '⭐', '🌳', '🌊', '🐋', '🦅', '🦋', '🐘', '🦒', '🐙', '🐧', '🌵'];
export const WORLD_PICTURES = ['🏠', '🏫', '🚲', '🚂', '✈️', '⛵', '🚁', '🏰', '🗼', '⛺', '📚', '🎸', '⚽', '🎨', '🔭', '⏰', '🎂', '🌉'];
