/**
 * Juste après un déploiement, un fichier pas encore en ligne reçoit la page d'accueil (statut 200) :
 * mise en cache à sa place, elle laisserait l'application blanche.
 */
export const isWrongAsset = (path: string, contentType: string | null) =>
  path !== '/' && !path.endsWith('.html') && (contentType ?? '').includes('text/html');
