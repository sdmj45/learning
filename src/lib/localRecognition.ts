/** Reconnaissance vocale locale et gratuite (Whisper tiny.en via transformers.js). Le modèle (~40 Mo) est téléchargé
 *  à la première utilisation puis mis en cache : ensuite, plus aucun envoi d'audio. Anglais seulement.
 *  L'enregistrement s'arrête tout seul après un silence ; on lit le micro directement (pas de MediaRecorder). */
export type Status = 'loading' | 'ready' | 'listening' | 'thinking';
export type Outcome = { text: string; error?: string; detail?: string };
export type OnStatus = (s: Status, detail?: string) => void;

const MODEL = 'Xenova/whisper-tiny.en';
/** Version d'ONNX Runtime dont on charge le .wasm (trop gros pour Cloudflare Pages) depuis un CDN. */
const WASM_CDN = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.0-dev.20260914-8d85527a0/dist/';
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let loading: Promise<any> | undefined;
let sink: OnStatus | undefined;
/** Dernière erreur de chargement du modèle (pour l'affichage de diagnostic). */
export let modelError = '';

const LOADING = 'couyaya.asr.loading';
const BLOCKED = 'couyaya.asr.localblocked';
const store = (op: 'get' | 'set' | 'del', key: string) => {
  try {
    if (op === 'get') return localStorage.getItem(key);
    if (op === 'set') localStorage.setItem(key, '1');
    else localStorage.removeItem(key);
  } catch {
    /* stockage indisponible */
  }
  return null;
};
/** Efface les marqueurs de panne (plantage, mémoire) pour laisser la reconnaissance se réessayer. */
export function resetRecognitionFlags() {
  store('del', LOADING);
  store('del', BLOCKED);
  store('del', 'couyaya.asr.frbroken');
}
/** Le modèle ne se charge jamais sur un appareil trop juste (mémoire < 4 Go) ni après un plantage au chargement : l'onglet planterait de nouveau. */
export function localAllowed(): boolean {
  if (typeof navigator === 'undefined') return false;
  // Le marqueur « chargement en cours » trouvé au démarrage = l'onglet a planté pendant le chargement la dernière fois.
  if (store('get', LOADING)) {
    store('set', BLOCKED);
    store('del', LOADING);
  }
  if (store('get', BLOCKED)) return false;
  const mem = (navigator as { deviceMemory?: number }).deviceMemory;
  if (mem !== undefined && mem < 4) return false;
  return typeof WebAssembly === 'object';
}
export const canRecordLocal = () => typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof AudioContext !== 'undefined' && localAllowed();

/** Vérifie le micro : 'ok', 'denied' (permission), 'nomic' (aucun micro) ou 'unsupported'. */
export async function checkMic(): Promise<'ok' | 'denied' | 'nomic' | 'unsupported'> {
  if (!navigator.mediaDevices?.getUserMedia) return 'unsupported';
  try {
    const s = await navigator.mediaDevices.getUserMedia({ audio: true });
    s.getTracks().forEach((t) => t.stop());
    return 'ok';
  } catch (e) {
    const n = (e as DOMException).name;
    return n === 'NotAllowedError' || n === 'SecurityError' ? 'denied' : n === 'NotFoundError' ? 'nomic' : 'unsupported';
  }
}

function model(onStatus?: OnStatus) {
  if (onStatus) sink = onStatus;
  if (!loading) {
    if (!localAllowed()) return Promise.reject(new Error('device-too-small'));
    store('set', LOADING);
    sink?.('loading', '0 %');
    const files = new Map<string, { loaded: number; total: number }>();
    loading = import('@huggingface/transformers')
      .then(({ env, pipeline }) => {
        if (env.backends.onnx.wasm) {
          env.backends.onnx.wasm.wasmPaths = WASM_CDN;
          // Un seul fil, sans worker de proxy : moins de mémoire et pas besoin de SharedArrayBuffer.
          env.backends.onnx.wasm.numThreads = 1;
          env.backends.onnx.wasm.proxy = false;
        }
        return pipeline('automatic-speech-recognition', MODEL, {
          dtype: 'q8',
          progress_callback: (p: { status: string; file?: string; loaded?: number; total?: number }) => {
            if (p.status !== 'progress' || !p.file) return;
            files.set(p.file, { loaded: p.loaded ?? 0, total: p.total ?? 0 });
            const all = [...files.values()];
            const total = all.reduce((s, f) => s + f.total, 0);
            if (total) sink?.('loading', `${Math.round((all.reduce((s, f) => s + f.loaded, 0) / total) * 100)} %`);
          }
        });
      })
      .then((asr) => {
        store('del', LOADING);
        modelError = '';
        sink?.('ready');
        return asr;
      })
      .catch((e) => {
        store('del', LOADING);
        loading = undefined;
        modelError = String((e as Error)?.message ?? e).slice(0, 160);
        throw e;
      });
  }
  return loading;
}

/** Précharge le modèle pour que la première phrase ne doive pas attendre. */
export const preload = (onStatus?: OnStatus) => model(onStatus);

export const clean = (raw: string) => raw.replace(/[\[(][^\])]*[\])]/g, ' ').replace(/\s+/g, ' ').trim();

/** Ramène des échantillons de `from` Hz à 16 000 Hz (interpolation linéaire). */
export function resample16k(samples: Float32Array, from: number): Float32Array {
  if (from === 16000) return samples;
  const ratio = from / 16000;
  const out = new Float32Array(Math.floor(samples.length / ratio));
  for (let i = 0; i < out.length; i++) {
    const pos = i * ratio;
    const a = Math.floor(pos);
    out[i] = samples[a] + ((samples[a + 1] ?? samples[a]) - samples[a]) * (pos - a);
  }
  return out;
}

const SILENCE_MS = 1300;
const NO_SPEECH_MS = 7000;
const MAX_MS = 12000;

export function listenLocal(onStatus?: OnStatus): { stop: () => void; result: Promise<Outcome> } {
  let stopFn = () => {};
  const result = (async (): Promise<Outcome> => {
    if (!canRecordLocal()) return { text: '', error: 'unsupported' };
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (e) {
      const n = (e as DOMException).name;
      return { text: '', error: n === 'NotFoundError' ? 'audio-capture' : 'not-allowed', detail: n };
    }
    const ctx = new AudioContext();
    await ctx.resume().catch(() => {});
    const source = ctx.createMediaStreamSource(stream);
    const tap = ctx.createScriptProcessor(4096, 1, 1);
    const chunks: Float32Array[] = [];
    const began = performance.now();
    let floor = Infinity;
    let spoke = 0;
    let lastLoud = 0;
    let stopped = false;
    tap.onaudioprocess = (e) => {
      const data = e.inputBuffer.getChannelData(0);
      chunks.push(new Float32Array(data));
      let sum = 0;
      for (let i = 0; i < data.length; i++) sum += data[i] * data[i];
      const rms = Math.sqrt(sum / data.length);
      const now = performance.now();
      if (now - began < 500) floor = Math.min(floor, rms);
      else if (rms > Math.max(0.02, floor * 3)) {
        spoke ||= now;
        lastLoud = now;
      }
    };
    source.connect(tap);
    tap.connect(ctx.destination);
    onStatus?.('listening');
    void model(onStatus).catch(() => {}); // le modèle se charge pendant que l'enfant parle
    const done = new Promise<void>((resolve) => {
      const timer = setInterval(() => {
        const now = performance.now();
        if (stopped || (spoke && now - lastLoud > SILENCE_MS) || (!spoke && now - began > NO_SPEECH_MS) || now - began > MAX_MS) {
          clearInterval(timer);
          resolve();
        }
      }, 100);
      stopFn = () => {
        stopped = true;
      };
    });
    await done;
    tap.onaudioprocess = null;
    source.disconnect();
    tap.disconnect();
    stream.getTracks().forEach((t) => t.stop());
    const rate = ctx.sampleRate;
    void ctx.close();
    if (!spoke) return { text: '', error: 'no-speech' };
    onStatus?.('thinking');
    try {
      const all = new Float32Array(chunks.reduce((n, c) => n + c.length, 0));
      let at = 0;
      for (const c of chunks) {
        all.set(c, at);
        at += c.length;
      }
      const asr = await model(onStatus);
      const out = await asr(resample16k(all, rate));
      onStatus?.('ready');
      return { text: clean((Array.isArray(out) ? out[0] : out).text ?? '') };
    } catch (e) {
      return { text: '', error: 'local-failed', detail: modelError || String((e as Error)?.message ?? e).slice(0, 160) };
    }
  })();
  return { stop: () => stopFn(), result };
}
