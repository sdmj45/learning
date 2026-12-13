import type { Child } from './db';

export const petName = (child?: Child) => child?.petName?.trim() || (child?.gender === 'girl' ? 'Pia' : 'Pip');

/** Clé du titre de la mascotte, au féminin pour les filles. */
export const petTitle = (child: Child | undefined, level: number) =>
  `pet.${child?.gender === 'girl' ? 'titlef' : 'title'}.${Math.min(level, 10)}`;
