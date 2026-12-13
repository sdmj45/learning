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
