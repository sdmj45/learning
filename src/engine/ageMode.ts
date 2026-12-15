/** Mode d'interaction selon l'âge : tout-petits (≤ 5 ans, maternelle, pas encore lecteurs) ou scolaire (dès le CP, 6 ans). */
export type AgeMode = 'toddler' | 'school';

export const TODDLER_MAX_AGE = 5;

export function ageMode(birthYear: number, year = new Date().getFullYear()): AgeMode {
  return year - birthYear <= TODDLER_MAX_AGE ? 'toddler' : 'school';
}
