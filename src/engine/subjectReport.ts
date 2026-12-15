import { DAY, dayKey } from './time';
import type { Attempt } from './types';

const rate = (list: Attempt[]) => (list.length ? list.filter((a) => a.correct).length / list.length : null);
const STRONG = 0.8;
const WEAK = 0.6;
const MIN_ATTEMPTS = 3;
/** En dessous de ce nombre de réponses, un pourcentage ne veut rien dire (« 100 % » sur 1 réponse) : on ne l'affiche pas. */
export const MIN_FOR_PERCENT = 20;

export interface DayStat {
  day: string;
  attempts: number;
  wrong: number;
  accuracy: number | null;
}

/** Une ligne par jour sur les `days` derniers jours, du plus ancien à aujourd'hui. */
export function dailyStats(attempts: Attempt[], days: number, now: number): DayStat[] {
  return Array.from({ length: days }, (_, i) => {
    const day = dayKey(now - (days - 1 - i) * DAY);
    const list = attempts.filter((a) => dayKey(a.at) === day);
    return { day, attempts: list.length, wrong: list.filter((a) => !a.correct).length, accuracy: rate(list) };
  });
}

export interface Change {
  /** Première moitié de la période. */
  before: { accuracy: number | null; wrongPerDay: number | null };
  /** Seconde moitié (la plus récente). */
  after: { accuracy: number | null; wrongPerDay: number | null };
}

/** Compare la première et la seconde moitié de la période ; les jours sans exercice ne comptent pas dans la moyenne d'erreurs. */
export function change(stats: DayStat[]): Change {
  const half = Math.floor(stats.length / 2);
  const part = (list: DayStat[]) => {
    const active = list.filter((d) => d.attempts > 0);
    const total = active.reduce((s, d) => s + d.attempts, 0);
    const wrong = active.reduce((s, d) => s + d.wrong, 0);
    return { accuracy: total ? (total - wrong) / total : null, wrongPerDay: active.length ? wrong / active.length : null };
  };
  return { before: part(stats.slice(0, half)), after: part(stats.slice(half)) };
}

export interface ConceptStat {
  conceptId: string;
  attempts: number;
  accuracy: number;
}
export interface SubjectStat {
  subject: string;
  attempts: number;
  accuracy: number;
  /** Précision sur les 14 derniers jours et sur les 14 précédents (null s'il n'y a rien). */
  recent: number | null;
  earlier: number | null;
  concepts: ConceptStat[];
  strong: ConceptStat[];
  weak: ConceptStat[];
}

/** Bilan par matière : points forts (≥ 80 %), points à travailler (< 60 %), évolution sur 14 jours. Les concepts sans matière connue sont ignorés. */
export function subjectStats(attempts: Attempt[], subjectOf: (conceptId: string) => string | undefined, now: number): SubjectStat[] {
  const bySubject = new Map<string, Attempt[]>();
  for (const a of attempts) {
    const s = subjectOf(a.conceptId);
    if (s) bySubject.set(s, [...(bySubject.get(s) ?? []), a]);
  }
  return [...bySubject].map(([subject, list]) => {
    const byConcept = new Map<string, Attempt[]>();
    for (const a of list) byConcept.set(a.conceptId, [...(byConcept.get(a.conceptId) ?? []), a]);
    const concepts = [...byConcept]
      .map(([conceptId, l]) => ({ conceptId, attempts: l.length, accuracy: rate(l)! }))
      .sort((a, b) => a.accuracy - b.accuracy);
    const enough = concepts.filter((c) => c.attempts >= MIN_ATTEMPTS);
    return {
      subject,
      attempts: list.length,
      accuracy: rate(list)!,
      recent: rate(list.filter((a) => a.at > now - 14 * DAY)),
      earlier: rate(list.filter((a) => a.at <= now - 14 * DAY && a.at > now - 28 * DAY)),
      concepts,
      strong: enough.filter((c) => c.accuracy >= STRONG).reverse(),
      weak: enough.filter((c) => c.accuracy < WEAK)
    };
  });
}
