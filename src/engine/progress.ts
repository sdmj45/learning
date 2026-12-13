import type { Attempt } from './types';

/**
 * Avancement d'une activité, recalculé à partir des essais : on compte les exercices
 * différents traités (réussis ou passés), sur toutes les séances.
 */
export function progress(activityId: string, count: number, attempts: Attempt[]) {
  const seen = new Set(attempts.filter((a) => a.activityId === activityId).map((a) => a.instanceId)).size;
  return { seen, rounds: Math.floor(seen / count), current: seen % count };
}
