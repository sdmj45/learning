import type { Attempt, ErrorType } from './types';

export interface ErrorPattern {
  conceptId: string;
  errorType: ErrorType;
  count: number;
  lastAt: number;
}

export function errorPatterns(attempts: Attempt[]): ErrorPattern[] {
  const map = new Map<string, ErrorPattern>();
  for (const a of attempts) {
    if (!a.errorType) continue;
    const key = `${a.conceptId}|${a.errorType}`;
    const p = map.get(key) ?? { conceptId: a.conceptId, errorType: a.errorType, count: 0, lastAt: 0 };
    p.count++;
    p.lastAt = Math.max(p.lastAt, a.at);
    map.set(key, p);
  }
  return [...map.values()].sort((a, b) => b.count - a.count || b.lastAt - a.lastAt);
}

/** Trois grandes causes d'erreur, pour guider le renforcement. */
export type ErrorCategory = 'concept' | 'careless' | 'reading';

const CATEGORY: Record<ErrorType, ErrorCategory> = {
  confusion: 'concept',
  incomplete: 'concept',
  calculation: 'careless',
  unit: 'careless',
  reading: 'reading',
  // Erreur non reconnue : par prudence on suppose une notion mal comprise.
  other: 'concept'
};

export const categoryOf = (type: ErrorType): ErrorCategory => CATEGORY[type];

export interface Mistake {
  instanceId: string;
  conceptId: string;
  activityId: string;
  errorType: ErrorType;
  category: ErrorCategory;
  at: number;
  /** Résolue quand la même question a ensuite été réussie. */
  resolved: boolean;
}

/** Cahier d'erreurs : un élément par question ratée au premier essai, du plus récent au plus ancien. */
export function mistakeBook(attempts: Attempt[]): Mistake[] {
  const byInstance = new Map<string, Attempt[]>();
  for (const a of attempts) byInstance.set(a.instanceId, [...(byInstance.get(a.instanceId) ?? []), a]);
  const out: Mistake[] = [];
  for (const list of byInstance.values()) {
    const sorted = [...list].sort((a, b) => a.at - b.at);
    const first = sorted[0];
    if (first.correct) continue;
    const errorType = first.errorType ?? 'other';
    out.push({
      instanceId: first.instanceId,
      conceptId: first.conceptId,
      activityId: first.activityId,
      errorType,
      category: categoryOf(errorType),
      at: first.at,
      resolved: sorted.some((a) => a.correct)
    });
  }
  return out.sort((a, b) => b.at - a.at);
}

/** Répartition des erreurs non résolues par cause, pour une notion ou toutes. */
export function categoryCounts(book: Mistake[], conceptId?: string): Record<ErrorCategory, number> {
  const counts: Record<ErrorCategory, number> = { concept: 0, careless: 0, reading: 0 };
  for (const m of book) if (!m.resolved && (!conceptId || m.conceptId === conceptId)) counts[m.category]++;
  return counts;
}

/** Notions à renforcer en priorité : cause « concept » la plus fréquente d'abord. */
export function weakConcepts(book: Mistake[]): string[] {
  const score = new Map<string, number>();
  for (const m of book) if (!m.resolved && m.category === 'concept') score.set(m.conceptId, (score.get(m.conceptId) ?? 0) + 1);
  return [...score].sort((a, b) => b[1] - a[1]).map(([id]) => id);
}
