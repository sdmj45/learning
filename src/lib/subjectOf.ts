import { activities } from './content';

const map = new Map(activities.map((a) => [a.conceptId, a.subject]));
/** Matière d'un concept (via ses activités) ; undefined pour un concept hors programme (ex. la lecture à voix haute). */
export const subjectOf = (conceptId: string): string | undefined => map.get(conceptId);
export const SUBJECT_ICON: Record<string, string> = { math: '📐', english: '👑', science: '🔬', history: '🏰', french: '📖', geography: '🌍', emc: '⚖️', chinese: '🀄' };
