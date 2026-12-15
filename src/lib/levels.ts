import { ageMode } from '../engine/ageMode';
import { GRADES, gradeOf, gradeRank, type Grade } from '../engine/curriculum';
import { subjectJourney } from '../engine/journey';
import { isOn, type SubjectPrefs } from '../engine/subjectPlan';
import type { Attempt } from '../engine/types';
import { activities, concepts } from './content';

const gradeOfConcept = new Map(concepts.concepts.map((c) => [c.id, c.grade as Grade | undefined]));

/**
 * Activités adaptées à l'âge : ce sont elles qui forment le parcours de l'enfant.
 * Celles dont la notion est d'une classe inférieure à la sienne restent accessibles mais « facultatives » (elles ne bloquent pas la suite),
 * de sorte que « Jouer » démarre au niveau de sa classe (un CP ne commence pas par les formes de grande section).
 */
export function forAge(birthYear: number, schoolLevel?: string, prefs?: SubjectPrefs) {
  const age = new Date().getFullYear() - birthYear;
  // Les matières facultatives (chinois) n'apparaissent que si le parent les a activées.
  const available = activities.filter((a) => isOn(prefs, a.subject));
  const suited = available.filter((a) => age >= a.ageRange[0] && age <= a.ageRange[1]);
  const list = suited.length ? suited : available;
  const toddler = ageMode(birthYear) === 'toddler';
  // Tout-petits : leurs niveaux (modèles « toddler-… ») passent en tête, sans devoir finir l'ancien parcours.
  // Dès 7 ans, ces niveaux de maternelle ne sont plus proposés.
  const kept = toddler ? list : age >= 7 ? list.filter((a) => !a.templates.some(isToddler)) : list;
  const grade = gradeRank(gradeOf({ birthYear, schoolLevel }));
  const below = (a: (typeof activities)[number]) => {
    const g = gradeOfConcept.get(a.conceptId);
    return !!g && GRADES.includes(g) && gradeRank(g) < grade;
  };
  const marked = kept.map((a) => {
    const base = toddler && a.templates.some(isToddler) ? { ...a, wave: 0 } : a;
    return below(a) ? { ...base, optional: true } : { ...base, optional: false };
  });
  // Une matière qui n'aurait que des niveaux facultatifs garde son parcours normal.
  const subjects = new Set(marked.map((a) => a.subject));
  for (const s of subjects) {
    const own = marked.filter((a) => a.subject === s);
    if (own.every((a) => a.optional)) for (const a of own) a.optional = false;
  }
  return marked;
}

const isToddler = (id: string) => id.startsWith('toddler-');

export const childJourney = (birthYear: number, attempts: Attempt[], schoolLevel?: string, prefs?: SubjectPrefs) =>
  subjectJourney(forAge(birthYear, schoolLevel, prefs), attempts, (a) => a.optional);
