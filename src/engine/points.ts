import type { Attempt } from './types';

export interface PointRule {
  correct: number;
  wrong: number;
  /** Ancien barème, gardé pour les essais antérieurs à `before` : la mascotte ne rapetisse pas quand on baisse les points. */
  legacy?: { correct: number; wrong: number; before: string };
}

/** Barème applicable à un essai fait à l'instant `at`. */
export function ruleAt(rule: PointRule, at: number): { correct: number; wrong: number } {
  return rule.legacy && at < Date.parse(rule.legacy.before) ? rule.legacy : rule;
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
    const r = ruleAt(rule, a.at);
    if (!a.correct) total = Math.max(0, total - r.wrong);
    else if (!solved.has(keyOf(a))) {
      solved.add(keyOf(a));
      total += r.correct;
      best = Math.max(best, total);
    }
  }
  return { total, best };
}
