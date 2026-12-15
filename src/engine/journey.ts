import type { Attempt } from './types';

export interface Stop {
  id: string;
  count: number;
  difficulty: number;
  step: number;
  wave?: number;
}

/** Part des questions à réussir pour passer un niveau. */
const PASS = 0.8;

export const needed = (count: number) => Math.ceil(count * PASS);

/** Questions différentes réussies dans une activité, toutes séances confondues. */
export function successes(activityId: string, attempts: Attempt[]): number {
  return new Set(attempts.filter((a) => a.activityId === activityId && a.correct).map((a) => a.instanceId)).size;
}

/**
 * Parcours en niveaux : les activités du plus facile au plus difficile, les matières se mélangeant.
 * Un niveau ne s'ouvre que lorsque tous les précédents sont réussis.
 */
export function journey<T extends Stop>(activities: T[], attempts: Attempt[]) {
  const ordered = [...activities].sort((a, b) => (a.wave ?? 1) - (b.wave ?? 1) || a.difficulty - b.difficulty || a.step - b.step);
  const done = ordered.map((a) => successes(a.id, attempts) >= needed(a.count));
  const first = done.indexOf(false);
  /** Indice du niveau à jouer ; égal à la longueur quand tout est terminé. */
  const current = first < 0 ? ordered.length : first;
  return { current, levels: ordered.map((activity, i) => ({ activity, done: done[i], open: i <= current })) };
}

/**
 * Parcours par matière : chaque matière a sa propre suite de niveaux, qui s'ouvrent un à un sans dépendre des autres.
 * Les niveaux « facultatifs » (d'une classe inférieure à celle de l'enfant) restent ouverts mais ne bloquent pas la suite : « Jouer » démarre à sa classe.
 * `levels` garde l'ordre général (vague, difficulté, étape) pour que les positions restent stables.
 */
export function subjectJourney<T extends Stop & { subject: string }>(activities: T[], attempts: Attempt[], optional: (a: T) => boolean = () => false) {
  const ordered = [...activities].sort((a, b) => (a.wave ?? 1) - (b.wave ?? 1) || a.difficulty - b.difficulty || a.step - b.step);
  const done = ordered.map((a) => successes(a.id, attempts) >= needed(a.count));
  /** Premier niveau non réussi de chaque matière. */
  const firstUndone = new Map<string, number>();
  ordered.forEach((a, i) => !done[i] && !optional(a) && !firstUndone.has(a.subject) && firstUndone.set(a.subject, i));
  const current = firstUndone.size ? Math.min(...firstUndone.values()) : ordered.length;
  return {
    current,
    firstUndone,
    levels: ordered.map((activity, i) => ({ activity, done: done[i], open: optional(activity) || i <= (firstUndone.get(activity.subject) ?? Infinity) }))
  };
}
