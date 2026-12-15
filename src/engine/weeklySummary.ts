import { DAY } from './time';
import { subjectStats } from './subjectReport';
import type { Attempt } from './types';

export interface WeekChild {
  name: string;
  questions: number;
  correct: number;
  days: number;
  strong: string[];
  weak: string[];
  stars: number;
}
export interface WeekSummary {
  week: string;
  children: WeekChild[];
}

/**
 * Résumé des 7 derniers jours pour le rapport hebdomadaire : seulement des totaux et des noms de matières,
 * jamais le détail des réponses. `label` traduit un identifiant de matière en texte lisible.
 */
export function weekSummary(
  kids: { name: string; attempts: Attempt[]; stars: number }[],
  subjectOf: (conceptId: string) => string | undefined,
  label: (subject: string) => string,
  now: number
): WeekSummary {
  const since = now - 7 * DAY;
  return {
    week: new Date(now).toISOString().slice(0, 10),
    children: kids.map((k) => {
      const week = k.attempts.filter((a) => a.at > since);
      const subjects = subjectStats(week, subjectOf, now);
      const pick = (kind: 'strong' | 'weak') => subjects.filter((s) => s[kind].length).sort((a, b) => b.attempts - a.attempts).slice(0, 3).map((s) => label(s.subject));
      return {
        name: k.name,
        questions: week.length,
        correct: week.filter((a) => a.correct).length,
        days: new Set(week.map((a) => new Date(a.at).toISOString().slice(0, 10))).size,
        strong: pick('strong'),
        weak: pick('weak'),
        stars: k.stars
      };
    })
  };
}
