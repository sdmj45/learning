import { progress } from './progress';
import type { Attempt } from './types';

export interface Stop {
  id: string;
  count: number;
  difficulty: number;
  step: number;
}

/**
 * Parcours en niveaux : les activités du plus facile au plus difficile, les matières se mélangeant.
 * Un niveau s'ouvre quand le précédent est terminé ; un niveau déjà terminé reste ouvert.
 */
export function journey<T extends Stop>(activities: T[], attempts: Attempt[]) {
  const ordered = [...activities].sort((a, b) => a.difficulty - b.difficulty || a.step - b.step);
  const done = ordered.map((a) => progress(a.id, a.count, attempts).rounds > 0);
  const first = done.indexOf(false);
  /** Indice du niveau à jouer ; égal à la longueur quand tout est terminé. */
  const current = first < 0 ? ordered.length : first;
  return { current, levels: ordered.map((activity, i) => ({ activity, done: done[i], open: done[i] || i === current })) };
}
