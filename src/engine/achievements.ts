import { firstAttempts } from './instances';
import type { Attempt } from './types';

/** Succès affichés dans le profil : un badge d'argile par succès (static/clay/badge-<id>.webp). */
export const ACHIEVEMENTS = ['first-star', 'perfect', 'streak-3', 'streak-7', 'streak-30', 'math', 'reader', 'explorer', 'all-islands', 'voice'] as const;
export type AchievementId = (typeof ACHIEVEMENTS)[number];

export const MATH_GOAL = 50;
export const READER_GOAL = 50;
export const PERFECT_RUN = 10;
export const EXPLORER_SUBJECTS = 3;
export const VOICE_GOAL = 10;

const DAY = 86_400_000;
const dayOf = (at: number, offsetMin: number) => Math.floor((at - offsetMin * 60_000) / DAY);

/** Plus longue série de jours consécutifs avec au moins un exercice (jours locaux). */
export function longestStreak(attempts: Attempt[], offsetMin = 0): number {
  const days = [...new Set(attempts.map((a) => dayOf(a.at, offsetMin)))].sort((a, b) => a - b);
  let best = 0;
  let run = 0;
  days.forEach((d, i) => {
    run = i > 0 && d === days[i - 1] + 1 ? run + 1 : 1;
    best = Math.max(best, run);
  });
  return best;
}

/** `subjectOfActivity` : matière d'une activité ; `allSubjects` : les matières ouvertes ; `offsetMin` : décalage horaire (minutes, comme Date#getTimezoneOffset). */
export function earned(attempts: Attempt[], subjectOfActivity: (activityId: string) => string | undefined, allSubjects: string[], offsetMin = 0): Record<AchievementId, boolean> {
  const firsts = firstAttempts(attempts);
  const correctIn = (subject: string) => firsts.filter((a) => a.correct && subjectOfActivity(a.activityId) === subject).length;
  let run = 0;
  let best = 0;
  for (const a of firsts) {
    run = a.correct ? run + 1 : 0;
    best = Math.max(best, run);
  }
  const played = new Set(attempts.map((a) => subjectOfActivity(a.activityId)).filter((s): s is string => !!s));
  const streak = longestStreak(attempts, offsetMin);
  return {
    'first-star': attempts.some((a) => a.correct),
    perfect: best >= PERFECT_RUN,
    'streak-3': streak >= 3,
    'streak-7': streak >= 7,
    'streak-30': streak >= 30,
    math: correctIn('math') >= MATH_GOAL,
    reader: correctIn('french') >= READER_GOAL,
    explorer: played.size >= EXPLORER_SUBJECTS,
    'all-islands': allSubjects.length > 0 && allSubjects.every((s) => played.has(s)),
    voice: attempts.filter((a) => a.inputMethod === 'voice').length >= VOICE_GOAL
  };
}
