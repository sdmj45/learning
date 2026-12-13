import { DAY, dayKey } from './time';
import type { Attempt } from './types';

/** Même jour, lendemain, 1 semaine, 1 mois. */
export const INTERVALS = [0, 1, 7, 30].map((d) => d * DAY);

/**
 * Recalcule la prochaine révision à partir des premiers essais d'une notion.
 * Une réussite sans indice, une fois l'échéance du jour atteinte, fait monter d'un palier ;
 * une erreur revient au premier palier.
 */
export function nextReview(firsts: Attempt[]): number | null {
  let level = 0;
  let due: number | null = null;
  for (const a of firsts) {
    if (!a.correct) {
      level = 0;
      due = a.at;
    } else if (a.hintsUsed === 0 && (due === null || dayKey(a.at) >= dayKey(due))) {
      level = Math.min(level + 1, INTERVALS.length - 1);
      due = a.at + INTERVALS[level];
    } else {
      due ??= a.at;
    }
  }
  return due;
}

export interface Due {
  conceptId: string;
  nextReviewAt: number | null;
  score: number;
  state: string;
}

/**
 * File de révision du jour : notions commencées dont l'échéance est passée,
 * la plus en retard d'abord, à égalité la moins bien maîtrisée. `limit` évite de noyer l'enfant.
 */
export function reviewQueue(items: Due[], now: number, limit = 3): string[] {
  return items
    .filter((m) => m.state !== 'none' && m.nextReviewAt !== null && m.nextReviewAt <= now)
    .sort((a, b) => a.nextReviewAt! - b.nextReviewAt! || a.score - b.score)
    .slice(0, limit)
    .map((m) => m.conceptId);
}
