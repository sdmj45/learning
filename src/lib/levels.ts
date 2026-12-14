import { ageMode } from '../engine/ageMode';
import { subjectJourney } from '../engine/journey';
import type { Attempt } from '../engine/types';
import { activities } from './content';

/** Activités adaptées à l'âge : ce sont elles qui forment le parcours de l'enfant. */
export function forAge(birthYear: number) {
  const age = new Date().getFullYear() - birthYear;
  const suited = activities.filter((a) => age >= a.ageRange[0] && age <= a.ageRange[1]);
  const list = suited.length ? suited : activities;
  // Tout-petits : leurs niveaux (modèles « toddler-… ») passent en tête, sans devoir finir l'ancien parcours.
  return ageMode(birthYear) === 'toddler' ? list.map((a) => (a.templates.some(isToddler) ? { ...a, wave: 0 } : a)) : list;
}

const isToddler = (id: string) => id.startsWith('toddler-');

export const childJourney = (birthYear: number, attempts: Attempt[]) => subjectJourney(forAge(birthYear), attempts);
