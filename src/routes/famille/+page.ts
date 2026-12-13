import { redirect } from '@sveltejs/kit';

/** Ancienne adresse de l'espace parents, gardée pour les favoris et raccourcis existants. */
export const load = () => redirect(307, '/parent');
