import type { Attempt } from './types';

/** Premier essai de chaque présentation d'exercice, par ordre chronologique. */
export function firstAttempts(attempts: Attempt[]): Attempt[] {
  const seen = new Set<string>();
  return [...attempts]
    .sort((a, b) => a.at - b.at)
    .filter((a) => !seen.has(a.instanceId) && !!seen.add(a.instanceId));
}
