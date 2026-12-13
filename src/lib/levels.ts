import { journey } from '../engine/journey';
import type { Attempt } from '../engine/types';
import { activities } from './content';

/** Activités adaptées à l'âge : ce sont elles qui forment le parcours de l'enfant. */
export function forAge(birthYear: number) {
  const age = new Date().getFullYear() - birthYear;
  const suited = activities.filter((a) => age >= a.ageRange[0] && age <= a.ageRange[1]);
  return suited.length ? suited : activities;
}

export const childJourney = (birthYear: number, attempts: Attempt[]) => journey(forAge(birthYear), attempts);
