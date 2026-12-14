/// <reference types="@sveltejs/kit" />
/// <reference no-default-lib="true"/>
/// <reference lib="esnext" />
/// <reference lib="webworker" />
import { build, files, version } from '$service-worker';

const sw = self as unknown as ServiceWorkerGlobalScope;
const CACHE = `learnnest-${version}`;
// Le paquet Android n'est pas mis en cache : on télécharge toujours la version en ligne.
const ASSETS = ['/', ...build, ...files.filter((f) => !f.endsWith('.apk'))];

sw.addEventListener('install', (event) => {
  // Pas de skipWaiting : une page ouverte garde sa version jusqu'à la fermeture de l'application,
  // sinon ses fichiers disparaîtraient en cours d'utilisation.
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)));
});
// La mise à jour n'est appliquée que sur demande (bouton dans l'application).
sw.addEventListener('message', (event) => {
  if (event.data === 'update') sw.skipWaiting();
});
sw.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => sw.clients.claim())
  );
});
sw.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== sw.location.origin) return;
  // Les routes de Cloudflare (connexion Access) doivent toujours atteindre le réseau.
  if (url.pathname.startsWith('/cdn-cgi/')) return;
  // Sans cela, le téléchargement recevrait la page de l'application.
  if (url.pathname.endsWith('.apk')) return;
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      // Toute navigation est servie par la coquille de l'application.
      const cached = await cache.match(event.request.mode === 'navigate' ? '/' : url.pathname);
      return cached ?? fetch(event.request);
    })
  );
});
