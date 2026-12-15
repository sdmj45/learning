import type { Rng } from './math-geometry/rng';
import type { Choice, Template } from './math-geometry/templates';

/**
 * Questions à glisser-déposer.
 * - « sort » : remettre des cartes dans l'ordre. Réponse = identifiants séparés par des virgules.
 * - « classify » : ranger chaque carte dans un panier. Réponse = `carte:panier`, dans l'ordre d'affichage des cartes.
 * La bonne réponse ne vient que de `solve` (déterministe) ; l'ordre d'affichage est mélangé par la graine.
 */

/** Une chaîne avec un émoji devient une image ; sinon c'est un texte (ou une clé de traduction). */
export const cardOf = (id: string, text: string): Choice => (/\p{Extended_Pictographic}/u.test(text) ? { id, pic: text } : { id, label: text });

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
