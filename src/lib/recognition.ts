/** Reconnaissance vocale du navigateur (Web Speech API). Sur Chrome, l'audio est envoyé à Google : connexion requise. */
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

export const canRecognize = () => !!ctor();

/** Écoute jusqu'à `stop()` ; rend le texte entendu, ou l'erreur (« not-allowed », « network »…). */
export function listen(lang = 'en-GB'): { stop: () => void; result: Promise<{ text: string; error?: string }> } {
  const R = ctor();
  if (!R) return { stop() {}, result: Promise.resolve({ text: '', error: 'unsupported' }) };
  const r = new R();
  r.lang = lang;
  r.interimResults = false;
  r.maxAlternatives = 1;
  let text = '';
  let error: string | undefined;
  const result = new Promise<{ text: string; error?: string }>((resolve) => {
    r.onresult = (e) => (text = Array.from(e.results, (x) => x[0].transcript).join(' '));
    r.onerror = (e) => (error = e.error);
    r.onend = () => resolve({ text, error });
  });
  r.start();
  return { stop: () => r.stop(), result };
}
