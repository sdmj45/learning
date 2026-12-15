import { DAY, dayKey } from './time';
import { categoryOf, type ErrorCategory } from './errors';
import type { Attempt } from './types';

/** Objectif quotidien : un repère doux, il ne bloque jamais le jeu (la pause s'en charge). */
export function dailyGoal(playedMs: number, goalMin: number) {
  const minutes = Math.floor(playedMs / 60_000);
  return { minutes, goal: goalMin, reached: minutes >= goalMin, percent: Math.min(100, Math.round((playedMs / 60_000 / goalMin) * 100)) };
}

export interface TimedSession {
  startedAt: number;
  durationMs: number;
}
export interface ConceptWeek {
  conceptId: string;
  attempts: number;
  accuracy: number;
  /** Précision de la semaine précédente, null si le concept n'y a pas été travaillé. */
  before: number | null;
}
export interface WeeklyReport {
  /** Les sept derniers jours, du plus ancien à aujourd'hui. */
  days: { day: string; minutes: number; attempts: number }[];
  minutes: number;
  activeDays: number;
  attempts: number;
  accuracy: number | null;
  /** Précision de la semaine précédente. */
  before: number | null;
  concepts: ConceptWeek[];
  /** Part des erreurs de la semaine par catégorie. */
  causes: Record<ErrorCategory, number>;
  /** Concepts à reprendre la semaine prochaine : précision basse sur assez d'essais. */
  focus: string[];
  /** Concepts en progrès (précision en hausse d'au moins 15 points). */
  progress: string[];
}

const rate = (list: Attempt[]) => (list.length ? list.filter((a) => a.correct).length / list.length : null);
const FOCUS_BELOW = 0.6;
const FOCUS_MIN_ATTEMPTS = 3;
const PROGRESS_GAIN = 0.15;

export function weeklyReport(attempts: Attempt[], sessions: TimedSession[], now: number): WeeklyReport {
  const keys = Array.from({ length: 7 }, (_, i) => dayKey(now - (6 - i) * DAY));
  const inWeek = attempts.filter((a) => keys.includes(dayKey(a.at)));
  const before = Array.from({ length: 7 }, (_, i) => dayKey(now - (13 - i) * DAY));
  const previous = attempts.filter((a) => before.includes(dayKey(a.at)));
  const days = keys.map((day) => ({
    day,
    minutes: Math.round(sessions.filter((s) => dayKey(s.startedAt) === day).reduce((sum, s) => sum + s.durationMs, 0) / 60_000),
    attempts: inWeek.filter((a) => dayKey(a.at) === day).length
  }));
  const ids = [...new Set(inWeek.map((a) => a.conceptId))];
  const concepts = ids
    .map((conceptId) => {
      const now_ = inWeek.filter((a) => a.conceptId === conceptId);
      return { conceptId, attempts: now_.length, accuracy: rate(now_)!, before: rate(previous.filter((a) => a.conceptId === conceptId)) };
    })
    .sort((a, b) => b.attempts - a.attempts);
  const causes: Record<ErrorCategory, number> = { concept: 0, careless: 0, reading: 0 };
  for (const a of inWeek) if (!a.correct && a.errorType) causes[categoryOf(a.errorType)]++;
  return {
    days,
    minutes: days.reduce((s, d) => s + d.minutes, 0),
    activeDays: days.filter((d) => d.attempts > 0).length,
    attempts: inWeek.length,
    accuracy: rate(inWeek),
    before: rate(previous),
    concepts,
    causes,
    focus: concepts.filter((c) => c.attempts >= FOCUS_MIN_ATTEMPTS && c.accuracy < FOCUS_BELOW).map((c) => c.conceptId),
    progress: concepts.filter((c) => c.before !== null && c.accuracy - c.before >= PROGRESS_GAIN).map((c) => c.conceptId)
  };
}

export type Suggestion = { key: 'focus'; conceptId: string } | { key: 'days'; n: number } | { key: 'goal' } | { key: 'ok' };

/** Suggestions pour la semaine suivante, déduites du rapport (sans IA, sans changer le plan). */
export function suggestions(report: WeeklyReport, goalMin: number): Suggestion[] {
  const list: Suggestion[] = report.focus.slice(0, 3).map((conceptId) => ({ key: 'focus', conceptId }));
  if (report.activeDays < 3) list.push({ key: 'days', n: report.activeDays });
  const active = report.days.filter((d) => d.attempts > 0);
  if (active.length && active.reduce((s, d) => s + d.minutes, 0) / active.length < goalMin) list.push({ key: 'goal' });
  return list.length ? list : [{ key: 'ok' }];
}
