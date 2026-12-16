// Écrit build/_headers (en-têtes de sécurité + CSP) et build/_routes.json après le build.
// La CSP autorise le script d'amorçage de SvelteKit par son empreinte (elle change à chaque build).
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

// Chaque page HTML a son propre script d'amorçage (index.html, et les pages générées au build comme decouvrir.html).
const pages = readdirSync('build').filter((f) => f.endsWith('.html'));
const inline = [
  ...new Set(
    pages.flatMap((f) => {
      const html = readFileSync(`build/${f}`, 'utf8');
      return [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map((m) => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`);
    })
  )
];
if (!readFileSync('build/index.html', 'utf8').includes('<script') || !inline.length) throw new Error('script d’amorçage introuvable dans build/index.html');

// Les pages générées contiennent déjà leur <title> : retire le titre générique de app.html (sinon deux <title>).
for (const f of pages.filter((x) => x !== 'index.html')) {
  const html = readFileSync(`build/${f}`, 'utf8');
  if ((html.match(/<title>/g) || []).length > 1) writeFileSync(`build/${f}`, html.replace('<title>Couyaya</title>', ''));
}

const csp = [
  "default-src 'self'",
  `script-src 'self' ${inline.join(' ')} 'wasm-unsafe-eval' https://static.cloudflareinsights.com https://cdn.jsdelivr.net https://challenges.cloudflare.com`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "media-src 'self' blob: data:",
  "worker-src 'self' blob:",
  "frame-src https://challenges.cloudflare.com",
  "connect-src 'self' https://challenges.cloudflare.com https://cloudflareinsights.com https://cdn.jsdelivr.net https://tessdata.projectnaptha.com https://huggingface.co https://*.huggingface.co https://*.hf.co",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'"
].join('; ');

const common = [
  'X-Content-Type-Options: nosniff',
  'X-Frame-Options: DENY',
  'Referrer-Policy: strict-origin-when-cross-origin',
  'Permissions-Policy: microphone=(self), camera=(), geolocation=(), payment=()',
  'Strict-Transport-Security: max-age=31536000'
];
// Tout est noindex (application privée sur invitation) sauf les pages publiques /decouvrir et /contact.
// Cloudflare Pages : « ! X-Robots-Tag » retire l'en-tête posé par la règle /*. Même liste que INDEXABLE dans src/routes/+layout.svelte.
const PUBLIC_INDEXABLE = ['/decouvrir', '/contact'];
const headers = `/*\n${[...common, 'X-Robots-Tag: noindex, nofollow', `Content-Security-Policy: ${csp}`].map((l) => `  ${l}`).join('\n')}\n`;
writeFileSync('build/_headers', headers + PUBLIC_INDEXABLE.map((p) => `\n${p}\n  ! X-Robots-Tag\n`).join(''));

// Les Functions ne servent que /api/* et la redirection pages.dev ; le reste reste statique (quota gratuit).
writeFileSync('build/_routes.json', JSON.stringify({ version: 1, include: ['/*'], exclude: ['/_app/*', '/clay/*', '/fluent/*', '/world/*', '/bg/*', '/fonts/*', '/anim/*', '/download/*', '/service-worker.js', '/manifest.webmanifest', '/favicon-32.png', '/couyaya-logo.png', '/og-share.jpg', '/icon-192.png', '/icon-512.png', '/icon-maskable-512.png', '/apple-touch-icon.png'] }, null, 2));
console.log('headers.mjs : _headers et _routes.json écrits');
