import type { Child } from './db';

/** Nom de la mascotte dans toutes les phrases dites à voix haute (enregistrées) : le nom donné par l'enfant n'y figure pas. */
export const BRAND = 'Couyaya';
export const petName = (child?: Child) => child?.petName?.trim() || 'Couyaya';

/** Clé du titre de la mascotte, au féminin pour les filles. */
export const petTitle = (child: Child | undefined, level: number) =>
  `pet.${child?.gender === 'girl' ? 'titlef' : 'title'}.${Math.min(level, 10)}`;
