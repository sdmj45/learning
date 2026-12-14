/** Réglages parentaux par matière : activée ou non, et priorité dans le mélange du jour. */
export type Priority = 'high' | 'mid' | 'low';
export interface SubjectPref {
  on?: boolean;
  priority?: Priority;
}
export type SubjectPrefs = Record<string, SubjectPref>;

export const PRIORITIES: Priority[] = ['high', 'mid', 'low'];
const WEIGHT: Record<Priority, number> = { high: 3, mid: 2, low: 1 };

export const isOn = (prefs: SubjectPrefs | undefined, subject: string) => prefs?.[subject]?.on !== false;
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
    const score = recentSubjects.filter((x) => x === s).length / weightOf(prefs, s);
    if (score < bestScore) {
      best = s;
      bestScore = score;
    }
  }
  return best ? next.get(best) : undefined;
}
