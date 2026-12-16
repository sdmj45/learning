import type { Handle } from '@sveltejs/kit';

/** Pages publiques indexables (prérendues). Toutes les autres pages (application, espace parents…) restent « noindex, nofollow » via app.html. */
export const INDEXABLE = ['/decouvrir', '/contact', '/code'];

export const handle: Handle = ({ event, resolve }) => {
  const indexable = INDEXABLE.includes(event.url.pathname.replace(/\/+$/, ''));
  return resolve(event, {
    transformPageChunk: ({ html }) =>
      indexable
        ? html
            .replace('<meta name="robots" content="noindex, nofollow" />', '<meta name="robots" content="index, follow, max-image-preview:large" />')
            // Titre et partage génériques de app.html : remplacés par ceux de la page.
            .replace('<title>Couyaya</title>', '')
            .replace(/<meta property="og:(title|description)" content="[^"]*" \/>\n?\s*/g, '')
        : html
  });
};
