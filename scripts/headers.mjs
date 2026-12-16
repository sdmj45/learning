// Écrit build/_headers (en-têtes de sécurité + CSP) et build/_routes.json après le build.
// La CSP autorise le script d'amorçage de SvelteKit par son empreinte (elle change à chaque build).
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';

// Les pages prérendues (/decouvrir, /contact, /code) ont leur propre script d'amorçage : on autorise l'empreinte de chacune.
const pages = ['index.html', ...readdirSync('build').filter((f) => f.endsWith('.html') && f !== 'index.html' && f !== '200.html')];
const inline = [...new Set(pages.flatMap((f) => [...readFileSync(`build/${f}`, 'utf8').matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map((m) => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`)))];
if (!inline.length) throw new Error('script d’amorçage introuvable dans build/index.html');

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
writeFileSync('build/_headers', `/*\n${[...common, `Content-Security-Policy: ${csp}`].map((l) => `  ${l}`).join('\n')}\n`);

// Les Functions ne servent que /api/* et la redirection pages.dev ; le reste reste statique (quota gratuit).
writeFileSync('build/_routes.json', JSON.stringify({ version: 1, include: ['/*'], exclude: ['/_app/*', '/clay/*', '/fluent/*', '/world/*', '/bg/*', '/fonts/*', '/anim/*', '/download/*', '/service-worker.js', '/manifest.webmanifest', '/favicon-32.png', '/couyaya-logo.png', '/og-share.jpg', '/icon-192.png', '/icon-512.png', '/icon-maskable-512.png', '/apple-touch-icon.png'] }, null, 2));
console.log('headers.mjs : _headers et _routes.json écrits');
