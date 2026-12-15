/** Reconnaissance vocale : Web Speech (Chrome, audio envoyé à Google) ; si elle ne marche pas (tablette sans services Google…), bascule
 *  automatiquement sur la reconnaissance locale gratuite (voir localRecognition.ts). */
import { canRecordLocal, listenLocal, type OnStatus, type Outcome } from './localRecognition';
export { checkMic, preload, modelError, type Status, type OnStatus } from './localRecognition';

type Result = { 0: { transcript: string } };
interface Recognizer {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: { results: ArrayLike<Result> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}
const ctor = (): (new () => Recognizer) | undefined =>
  (globalThis as { SpeechRecognition?: new () => Recognizer; webkitSpeechRecognition?: new () => Recognizer }).SpeechRecognition ??
  (globalThis as { webkitSpeechRecognition?: new () => Recognizer }).webkitSpeechRecognition;

const KEY = 'couyaya.asr';
export type Mode = 'auto' | 'local';
export const asrMode = (): Mode => {
  try {
    return localStorage.getItem(KEY) === 'local' ? 'local' : 'auto';
  } catch {
    return 'auto';
  }
};
export const setAsrMode = (m: Mode) => {
  try {
    localStorage.setItem(KEY, m);
  } catch {
    /* stockage indisponible */
  }
};
/** Erreurs Web Speech qui signifient « ce service ne marchera pas ici ». */
const BROKEN = new Set(['network', 'service-not-allowed', 'language-not-supported', 'unsupported']);
let silent = 0;

export const canRecognize = () => !!ctor() || canRecordLocal();
/** Mode effectivement utilisé maintenant. */
export const activeMode = (): 'web' | 'local' => (ctor() && asrMode() === 'auto' ? 'web' : 'local');

/** Écoute jusqu'à `stop()` ; rend le texte entendu, ou l'erreur (« not-allowed », « network », « switched »…).
 *  « switched » : la reconnaissance du navigateur ne marche pas, le mode local est activé, il faut réessayer. */
export function listen(lang = 'en-GB', onStatus?: OnStatus): { stop: () => void; result: Promise<Outcome> } {
  const local = () => (lang.startsWith('en') ? listenLocal(onStatus) : { stop() {}, result: Promise.resolve({ text: '', error: 'unsupported' }) });
  const R = ctor();
  if (!R || asrMode() === 'local') return local();
  const r = new R();
  r.lang = lang;
  r.interimResults = false;
  r.maxAlternatives = 1;
  let text = '';
  let error: string | undefined;
  const began = performance.now();
  let chained: (() => void) | undefined;
  const result = new Promise<Outcome>((resolve) => {
    r.onresult = (e) => (text = Array.from(e.results, (x) => x[0].transcript).join(' '));
    r.onerror = (e) => (error = e.error);
    r.onend = () => {
      const empty = !text && (!error || error === 'no-speech');
      silent = empty ? silent + 1 : 0;
      // Fin quasi immédiate sans rien entendu : le service ne répond pas (tablette sans services Google).
      const instant = empty && performance.now() - began < 1500;
      const broken = (error && BROKEN.has(error)) || instant || silent >= 2;
      if (broken && lang.startsWith('en') && canRecordLocal()) {
        setAsrMode('local');
        silent = 0;
        // Rien n'a été dit avant l'échec : on enchaîne directement sur l'écoute locale, sans demander de recommencer.
        if (instant || error === 'service-not-allowed' || error === 'language-not-supported') {
          const next = listenLocal(onStatus);
          chained = next.stop;
          return void next.result.then(resolve);
        }
        return resolve({ text: '', error: 'switched' });
      }
      resolve({ text, error });
    };
  });
  try {
    r.start();
    onStatus?.('listening');
  } catch {
    return local();
  }
  return { stop: () => (chained ? chained() : r.stop()), result };
}
