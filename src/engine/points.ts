import type { Attempt } from './types';

export interface PointRule {
  correct: number;
  wrong: number;
}

export interface Score {
  total: number;
  /** Meilleur score jamais atteint : la mascotte grandit avec lui et ne rapetisse donc jamais. */
  best: number;
}

/**
 * Score recalculé à partir des essais, dans l'ordre : une question nouvelle réussie ajoute des points,
 * une erreur en retire, sans jamais passer sous zéro. Refaire une question réussie ne rapporte rien.
 */
export function points(rule: PointRule, attempts: Attempt[], keyOf: (a: Attempt) => string): Score {
  const solved = new Set<string>();
  let total = 0;
  let best = 0;
  for (const a of [...attempts].sort((x, y) => x.at - y.at)) {
    if (!a.correct) total = Math.max(0, total - rule.wrong);
    else if (!solved.has(keyOf(a))) {
      solved.add(keyOf(a));
      total += rule.correct;
      best = Math.max(best, total);
    }
  }
  return { total, best };
}
