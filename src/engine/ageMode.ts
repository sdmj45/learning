/** Mode d'interaction selon l'âge : tout-petits (≤ 6 ans, pas encore lecteurs) ou scolaire. */
export type AgeMode = 'toddler' | 'school';

export const TODDLER_MAX_AGE = 6;

export function ageMode(birthYear: number, year = new Date().getFullYear()): AgeMode {
  return year - birthYear <= TODDLER_MAX_AGE ? 'toddler' : 'school';
}
