/** Réglages parentaux par matière : activée ou non, et priorité dans le mélange du jour. */
export type Priority = 'high' | 'mid' | 'low';
export interface SubjectPref {
  on?: boolean;
  priority?: Priority;
}
export type SubjectPrefs = Record<string, SubjectPref>;

export const PRIORITIES: Priority[] = ['high', 'mid', 'low'];
const WEIGHT: Record<Priority, number> = { high: 3, mid: 2, low: 1 };

/** Matières facultatives : désactivées tant que le parent ne les a pas activées pour l'enfant. */
export const OPTIONAL_SUBJECTS = ['chinese'];
export const isOptional = (subject: string) => OPTIONAL_SUBJECTS.includes(subject);
export const isOn = (prefs: SubjectPrefs | undefined, subject: string) => prefs?.[subject]?.on ?? !isOptional(subject);
export const priorityOf = (prefs: SubjectPrefs | undefined, subject: string): Priority => prefs?.[subject]?.priority ?? 'mid';
export const weightOf = (prefs: SubjectPrefs | undefined, subject: string) => WEIGHT[priorityOf(prefs, subject)];

export interface MixLevel {
  activity: { id: string; subject: string };
  index: number;
}

/**
 * Mélange du jour : parmi les matières activées qui ont un niveau ouvert, celle qui est la plus en retard
 * sur sa part (selon la priorité) d'après les dernières séances. Rend le prochain niveau de cette matière.
 */
export function pickMixed<L extends MixLevel>(
  next: Map<string, L>,
  recentSubjects: string[],
  prefs: SubjectPrefs | undefined,
  order: string[]
): L | undefined {
  const candidates = order.filter((s) => next.has(s) && isOn(prefs, s));
  let best: string | undefined;
  let bestScore = Infinity;
  for (const s of candidates) {
    // Petite pénalité pour la matière faite juste avant : on alterne quand c'est possible.
    const score = (recentSubjects.filter((x) => x === s).length + (recentSubjects[recentSubjects.length - 1] === s ? 0.5 : 0)) / weightOf(prefs, s);
    if (score < bestScore) {
      best = s;
      bestScore = score;
    }
  }
  return best ? next.get(best) : undefined;
}

/** Indice (dans `levels`) du prochain niveau du mélange du jour, ou -1 s'il n'y en a pas. */
export function nextMixedIndex(
  levels: { activity: { id: string; subject: string } }[],
  firstUndone: Map<string, number>,
  attempts: { activityId: string; at: number }[],
  prefs: SubjectPrefs | undefined
): number {
  const subjectOf = new Map(levels.map((l) => [l.activity.id, l.activity.subject]));
  const recent = [...attempts].sort((a, b) => a.at - b.at).slice(-30).flatMap((a) => subjectOf.get(a.activityId) ?? []);
  const open = new Map([...firstUndone].map(([subject, index]) => [subject, { activity: levels[index].activity, index }]));
  return pickMixed(open, recent, prefs, [...open.keys()])?.index ?? -1;
}
