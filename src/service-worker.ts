/// <reference types="@sveltejs/kit" />
/// <reference no-default-lib="true"/>
/// <reference lib="esnext" />
/// <reference lib="webworker" />
import { build, files, version } from '$service-worker';
import { isWrongAsset } from './lib/assets';

const sw = self as unknown as ServiceWorkerGlobalScope;
const CACHE = `learnnest-${version}`;
// Le .wasm d'ONNX est retiré du build (trop gros pour Pages) et chargé depuis un CDN.
// Les images des jeux (/games/) ne sont pas précachées : gardées en cache à la première utilisation.
// Le paquet Android n'est pas mis en cache : on télécharge toujours la version en ligne.
const ASSETS = ['/', ...build.filter((f) => !f.endsWith('.wasm') && f !== '/content-packs.json'), ...files.filter((f) => !f.endsWith('.apk') && !f.startsWith('/games/') && !f.startsWith('/zh/') && !f.startsWith('/gs/') && !f.startsWith('/castle/') && !f.startsWith('/code-img/') && !f.endsWith('.mp3'))];
/** Paquets de questions par classe : pas précachés (on ne télécharge que ce dont l'enfant a besoin), mais gardés en cache dès qu'ils sont reçus. */
async function packFiles(): Promise<string[]> {
  try {
    const res = await fetch('/content-packs.json', { cache: 'reload' });
    return res.ok ? ((await res.json()) as { files: string[] }).files : [];
  } catch {
    return [];
  }
}

const wrong = (path: string, res: Response) => isWrongAsset(path, res.headers.get('content-type'));

/** Tout ou rien, sans passer par le cache du navigateur : au moindre fichier faux, l'ancienne version reste. */
async function fill() {
  const cache = await caches.open(CACHE);
  const lazy = new Set(await packFiles());
  try {
    await Promise.all(
      ASSETS.filter((path) => !lazy.has(path)).map(async (path) => {
        const res = await fetch(path, { cache: 'reload' });
        if (!res.ok || wrong(path, res)) throw new Error(`Fichier indisponible : ${path}`);
        await cache.put(path, res);
      })
    );
  } catch (error) {
    await caches.delete(CACHE);
    throw error;
  }
}

/** Une ancienne version a-t-elle gardé des pages à la place de ses fichiers ? */
async function damaged() {
  for (const key of await caches.keys()) {
    if (key === CACHE || key.startsWith('code-voice')) continue;
    const cache = await caches.open(key);
    for (const request of await cache.keys()) {
      const res = await cache.match(request);
      if (res && wrong(new URL(request.url).pathname, res)) return true;
    }
  }
  return false;
}

sw.addEventListener('install', (event) => {
  // Pas de skipWaiting en temps normal : une page ouverte garde sa version jusqu'à la fermeture de
  // l'application. Seule exception : la version en place est abîmée et ne peut plus s'afficher.
  event.waitUntil(fill().then(async () => void ((await damaged()) && (await sw.skipWaiting()))));
});
// La mise à jour n'est appliquée que sur demande (bouton dans l'application).
sw.addEventListener('message', (event) => {
  if (event.data === 'update') sw.skipWaiting();
});
sw.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && !k.startsWith('code-voice')).map((k) => caches.delete(k))))
      .then(() => sw.clients.claim())
  );
});
sw.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== sw.location.origin) return;
  // Les routes de Cloudflare (connexion Access) doivent toujours atteindre le réseau.
  if (url.pathname.startsWith('/cdn-cgi/') || url.pathname.startsWith('/api/')) return;
  // Sans cela, le téléchargement recevrait la page de l'application.
  if (url.pathname.endsWith('.apk') || url.pathname.endsWith('.mp3')) return;
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      // Toute navigation est servie par la coquille de l'application.
      const cached = await cache.match(event.request.mode === 'navigate' ? '/' : url.pathname);
      if (cached && (event.request.mode === 'navigate' || !wrong(url.pathname, cached))) return cached;
      const res = await fetch(event.request, cached ? { cache: 'reload' } : undefined);
      // Un paquet de questions reçu reste disponible hors ligne.
      if (res.ok && !cached && (url.pathname.startsWith('/_app/immutable/') || url.pathname.startsWith('/games/') || url.pathname.startsWith('/zh/') || url.pathname.startsWith('/gs/') || url.pathname.startsWith('/castle/') || url.pathname.startsWith('/code-img/')) && !wrong(url.pathname, res)) await cache.put(url.pathname, res.clone());
      return res;
    })
  );
});
