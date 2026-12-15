/** Partage de Couyaya : liens simples vers les messageries, sans script tiers ni suivi. */
export const SHARE_PATH = '/decouvrir';
export const SHARE_TITLE = 'Couyaya — apprendre en jouant';
export const SHARE_TEXT =
  "Couyaya : une appli gratuite pour que les enfants révisent le programme de l'école en jouant, avec pauses automatiques et sans publicité. En test privé pour l'instant : il faut un code d'invitation, à demander via « Nous contacter ».";

export function shareLinks(origin: string) {
  const url = origin + SHARE_PATH;
  const both = `${SHARE_TEXT} ${url}`;
  return {
    url,
    whatsapp: `https://wa.me/?text=${encodeURIComponent(both)}`,
    email: `mailto:?subject=${encodeURIComponent(SHARE_TITLE)}&body=${encodeURIComponent(both)}`,
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`
  };
}
