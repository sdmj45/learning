#!/usr/bin/env node
/**
 * Contrôle rapide d'un site Couyaya : pages clés, fichiers de marque, manifeste, taille des images.
 * Usage : node scripts/smoke.mjs <url de base> [--retries N]   (ex. http://localhost:4173 ou https://learn.couyaya.com)
 * Sort avec un code non nul au premier échec ; ne touche à aucune donnée.
 */
const base = (process.argv[2] ?? '').replace(/\/$/, '');
if (!base) {
  console.error('Usage : node scripts/smoke.mjs <url>');
  process.exit(2);
}
const retries = Number(process.argv[process.argv.indexOf('--retries') + 1]) || 1;

/** [chemin, type attendu (début), taille maximale en Ko, texte attendu dans le corps] */
const CHECKS = [
  ['/', 'text/html', 60, '<title>'],
  ['/decouvrir', 'text/html', 60, ''],
  ['/mentions-legales', 'text/html', 60, ''],
  ['/contact', 'text/html', 60, ''],
  ['/connexion', 'text/html', 60, ''],
  ['/manifest.webmanifest', 'application/manifest+json|application/json', 8, '"Couyaya"'],
  ['/couyaya-logo.png', 'image/png', 200, ''],
  ['/fonts/baloo2-800.woff2', 'font/woff2|application/font-woff2|application/octet-stream', 30, ''],
  ['/icon-192.png', 'image/png', 80, ''],
  ['/apple-touch-icon.png', 'image/png', 80, ''],
  ['/og-share.jpg', 'image/jpeg', 150, ''],
  ['/clay/couyaya-1.webp', 'image/webp', 60, ''],
  ['/world/bg.webp', 'image/webp', 120, ''],
  ['/anim/correct.json', 'application/json', 30, '"layers"']
];

let failed = 0;
async function once(path, type, maxKb, needle) {
  const res = await fetch(base + path, { redirect: 'follow' });
  const body = Buffer.from(await res.arrayBuffer());
  const kind = res.headers.get('content-type') ?? '';
  const problems = [];
  if (res.status !== 200) problems.push(`statut ${res.status}`);
  if (!type.split('|').some((t) => kind.startsWith(t))) problems.push(`type ${kind}`);
  if (body.length > maxKb * 1024) problems.push(`${Math.round(body.length / 1024)} Ko (> ${maxKb})`);
  if (needle && !body.toString('utf8').includes(needle)) problems.push(`texte « ${needle} » absent`);
  // Une page inconnue renvoie l'application (repli SPA) : un fichier de marque ne doit jamais être du HTML.
  if (!type.startsWith('text/html') && kind.startsWith('text/html')) problems.push('HTML à la place du fichier');
  return problems;
}
for (const [path, type, maxKb, needle] of CHECKS) {
  let problems = [];
  for (let i = 0; i < retries; i++) {
    try {
      problems = await once(path, type, maxKb, needle);
    } catch (e) {
      problems = [String(e.message ?? e)];
    }
    if (!problems.length) break;
    if (i < retries - 1) await new Promise((r) => setTimeout(r, 5000));
  }
  console.log(`${problems.length ? '✗' : '✓'} ${path}${problems.length ? ' — ' + problems.join(', ') : ''}`);
  if (problems.length) failed++;
}
if (failed) {
  console.error(`${failed} contrôle(s) en échec`);
  process.exit(1);
}
console.log('Tout est en ordre.');
