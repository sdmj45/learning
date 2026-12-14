/** Reconnaissance vocale locale et gratuite (Whisper tiny.en via transformers.js). Le modèle (~40 Mo) est téléchargé
 *  à la première utilisation puis mis en cache : ensuite, plus aucun envoi d'audio, même hors connexion. Anglais seulement. */
export type Status = 'loading' | 'ready' | 'listening' | 'thinking';
export type Outcome = { text: string; error?: string };

const MODEL = 'Xenova/whisper-tiny.en';
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let loading: Promise<any> | undefined;

export const canRecordLocal = () =>
  typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined';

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

function model(onStatus?: (s: Status) => void) {
  if (!loading) {
    onStatus?.('loading');
    loading = import('@huggingface/transformers')
      .then(({ env, pipeline }) => {
        // Le .wasm d'ONNX (~27 Mo) dépasse la limite de 25 Mo de Cloudflare Pages : on le charge depuis un CDN (retiré du build, voir « postbuild »).
        if (env.backends.onnx.wasm) env.backends.onnx.wasm.wasmPaths = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.0-dev.20260914-8d85527a0/dist/';
        return pipeline('automatic-speech-recognition', MODEL, { dtype: 'q8' });
      })
      .catch((e) => {
        loading = undefined;
        throw e;
      });
  }
  return loading;
}

/** Précharge le modèle (appelé quand on bascule en mode local). */
export const preload = (onStatus?: (s: Status) => void) => model(onStatus).then(() => onStatus?.('ready'));

export const clean = (raw: string) => raw.replace(/[\[(][^\])]*[\])]/g, ' ').replace(/\s+/g, ' ').trim();

export function listenLocal(onStatus?: (s: Status) => void): { stop: () => void; result: Promise<Outcome> } {
  let stopFn = () => {};
  const result = (async (): Promise<Outcome> => {
    if (!canRecordLocal()) return { text: '', error: 'unsupported' };
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (e) {
      const n = (e as DOMException).name;
      return { text: '', error: n === 'NotFoundError' ? 'audio-capture' : 'not-allowed' };
    }
    const rec = new MediaRecorder(stream);
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    const ended = new Promise<void>((r) => (rec.onstop = () => r()));
    stopFn = () => rec.state !== 'inactive' && rec.stop();
    rec.start();
    onStatus?.('listening');
    void model(onStatus).catch(() => {}); // charge en arrière-plan pendant que l'enfant parle
    await ended;
    stream.getTracks().forEach((t) => t.stop());
    onStatus?.('thinking');
    try {
      const ctx = new AudioContext({ sampleRate: 16000 });
      const audio = (await ctx.decodeAudioData(await new Blob(chunks).arrayBuffer())).getChannelData(0);
      void ctx.close();
      if (audio.length < 4000) return { text: '', error: 'no-speech' };
      const asr = await model(onStatus);
      const out = await asr(audio);
      onStatus?.('ready');
      return { text: clean((Array.isArray(out) ? out[0] : out).text ?? '') };
    } catch {
      return { text: '', error: 'local-failed' };
    }
  })();
  return { stop: () => stopFn(), result };
}
