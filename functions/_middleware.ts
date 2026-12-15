/** Redirige les adresses *.pages.dev vers le domaine officiel et ajoute des en-têtes de sécurité aux réponses des Functions. */
const HOME = 'https://learn.couyaya.com';

export const onRequest = async (context: { request: Request; next: () => Promise<Response> }) => {
  const url = new URL(context.request.url);
  if (url.hostname.endsWith('.pages.dev')) return Response.redirect(`${HOME}${url.pathname}${url.search}`, 301);
  const response = await context.next();
  if (!url.pathname.startsWith('/api/')) return response;
  const out = new Response(response.body, response);
  out.headers.set('X-Content-Type-Options', 'nosniff');
  out.headers.set('X-Frame-Options', 'DENY');
  out.headers.set('Referrer-Policy', 'no-referrer');
  out.headers.set('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'");
  if (!out.headers.has('cache-control')) out.headers.set('cache-control', 'no-store');
  return out;
};
