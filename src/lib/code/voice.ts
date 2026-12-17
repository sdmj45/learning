/** Lecture à voix haute des questions du code (pistes MP3 générées à l'avance, static/voice/code/). Mises en cache au premier usage : lisibles hors ligne. */
const CACHE = 'code-voice-v1';
let manifest: Record<string, string> | undefined;
let loading: Promise<Record<string, string>> | undefined;
let audio: HTMLAudioElement | undefined;
let objectUrl: string | undefined;

const hash = (s: string) => {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
};

async function cached(url: string, fresh: boolean): Promise<Response | undefined> {
  const cache = 'caches' in self ? await caches.open(CACHE) : undefined;
  if (!fresh) {
    const hit = await cache?.match(url);
    if (hit) return hit;
  }
  try {
    const res = await fetch(url, fresh ? { cache: 'no-cache' } : undefined);
    if (res.ok && !(res.headers.get('content-type') ?? '').includes('text/html')) {
      await cache?.put(url, res.clone());
      return res;
    }
  } catch {
    /* hors ligne */
  }
  return fresh ? cache?.match(url) : undefined;
}

export function loadVoice(): Promise<Record<string, string>> {
  loading ??= cached('/voice/code/manifest.json', true)
    .then((r) => r?.json() as Promise<Record<string, string>>)
    .then((m) => (manifest = m ?? {}))
    .catch(() => (manifest = {}));
  return loading;
}
export const hasVoice = (id: string) => !!manifest?.[id];

export function stopVoice() {
  audio?.pause();
  audio = undefined;
  if (objectUrl) URL.revokeObjectURL(objectUrl);
  objectUrl = undefined;
}

/** Lit la piste de la question ; résout quand elle est finie (ou interrompue). */
export async function playVoice(id: string, onState?: (playing: boolean) => void): Promise<void> {
  await loadVoice();
  const text = manifest?.[id];
  if (!text) return;
  stopVoice();
  const res = await cached(`/voice/code/${id}.mp3?h=${hash(text)}`, false);
  if (!res) return;
  const blob = await res.blob();
  stopVoice();
  objectUrl = URL.createObjectURL(blob);
  const a = (audio = new Audio(objectUrl));
  onState?.(true);
  await new Promise<void>((done) => {
    a.onended = a.onpause = a.onerror = () => done();
    a.play().catch(() => done());
  });
  if (audio === a) onState?.(false);
}
