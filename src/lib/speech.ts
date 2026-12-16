import { quietFor } from './music';
let manifest: Promise<Record<string, string>> | null = null;
/** Phrases de la mascotte enregistrées (Gemini TTS, content-gen/voice.py) : { "fr/pet.cheer.done": "texte" } → lecture du fichier /voice/<clé>.mp3. */
let recorded: Promise<Map<string, string>> | null = null;
let player: HTMLAudioElement | undefined;
const recordedFile = async (lang: SpeechLang, text: string) => {
  recorded ??= fetch('/voice/manifest.json')
    .then((r) => (r.ok ? r.json() : {}))
    .catch(() => ({}))
    .then((m: Record<string, string>) => new Map(Object.entries(m).map(([k, v]) => [`${k.split('/')[0]}|${v}`, `/voice/${k}.mp3`])));
  return (await recorded).get(`${lang}|${text}`);
};

/** Voix françaises fiables, par ordre de préférence. */
const PREFERRED = ['Google français', 'Thomas', 'Marie', 'Amélie', 'Jacques'];
const PREFERRED_ZH = ['Google 普通话（中国大陆）', 'Tingting', 'Ting-Ting', 'Meijia', 'Lili', 'Huihui'];
const PREFERRED_EN = ['Google UK English Female', 'Google US English', 'Samantha', 'Daniel'];
/**
 * Ce qu'on fait réentendre après une bonne réponse : la phrase complétée, sinon la réponse
 * choisie ; si la réponse n'est qu'une image ou un chiffre, le mot entendu.
 */
export function echo(word: string | undefined, answer: string): string {
  if (word?.includes('___')) return word.replace('___', answer);
  return /\p{L}/u.test(answer) ? answer : (word ?? answer);
}

/** Débit de lecture ; nettement plus lent pour les plus jeunes. */
export type SpeechLang = 'fr' | 'en' | 'zh';
export const rate = (lang: SpeechLang, slow: boolean) => (slow ? { fr: 0.8, en: 0.65, zh: 0.7 } : { fr: 1, en: 0.9, zh: 0.9 })[lang];

/** Voix haute qualité téléchargées sur l'appareil, les plus naturelles. */
const HIGH_QUALITY = /premium|enhanced|améliorée|supérieure|natural|neural|online|wavenet|network/i;

/**
 * Choisit explicitement une voix : sur macOS, la voix par défaut de Chrome peut rester muette.
 */
export function pickVoice<V extends { name: string; lang: string; localService: boolean }>(
  voices: V[],
  online = true,
  lang: SpeechLang = 'fr'
): V | undefined {
  // Une voix distante ne fonctionne pas hors connexion.
  const french = voices.filter((v) => v.lang.replace('_', '-').startsWith(lang) && (online || v.localService));
  const best = french.find((v) => HIGH_QUALITY.test(v.name));
  if (best) return best;
  for (const name of lang === 'fr' ? PREFERRED : lang === 'zh' ? PREFERRED_ZH : PREFERRED_EN) {
    const found = french.find((v) => v.name === name);
    if (found) return found;
  }
  const exact = lang === 'fr' ? 'fr-FR' : lang === 'zh' ? 'zh-CN' : 'en-GB';
  return french.find((v) => v.localService && v.lang.replace('_', '-') === exact) ?? french.find((v) => v.lang.replace('_', '-') === exact) ?? french[0];
}

/** Écrit les unités en toutes lettres pour qu'elles soient lues correctement. */
export function spoken(text: string): string {
  return text
    .replace(/(\d+|\?) ?(cm|m)²/g, (_, n, u) => `${n} ${u === 'cm' ? 'centimètres' : 'mètres'} carrés`)
    .replace(/(\d+) ?cm\b/g, '$1 centimètres')
    .replace(/(\d+) m(?![\p{L}²])/gu, '$1 mètres')
    .replace(/\b1 (centimètre|mètre)s( carré)?s?/g, (_, u, c) => `1 ${u}${c ?? ''}`)
    .replace(/ × /g, ' fois ');
}

/**
 * Prépare le texte pour une lecture naturelle : on retire émojis et symboles, les blancs (___) deviennent une courte pause,
 * puis on découpe en phrases et propositions. Chaque morceau est lu séparément, avec la bonne intonation et une vraie pause
 * (les synthèses de tablette lisent mal les longs textes et ignorent la ponctuation interne).
 */
export function prepare(text: string): string[] {
  // Un blanc (_ ou ___) est une coupure : jamais lu « tiret bas » ni « points de suspension ».
  const segments = text.split(/_+|\.{3,}|…/);
  const out: string[] = [];
  for (const segment of segments) out.push(...prepareSegment(segment));
  return out;
}

function prepareSegment(text: string): string[] {
  const clean = text
    .replace(/\p{Extended_Pictographic}|\uFE0F|\u200D/gu, ' ')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\s*[«»"]\s*/g, ', ')
    .replace(/\s*[→>]\s*/g, ', ')
    .replace(/[*#|\\~^<>{}[\]]+/g, ' ')
    .replace(/\s+\/\s+|\/+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const parts = clean.match(/[^.!?;:。！？；：]+[.!?;:。！？；：]*/g) ?? [clean];
  const out: string[] = [];
  for (const raw of parts) {
    const part = raw.replace(/^[,\s]+|[,\s]+$/g, '').trim();
    if (!part || !/\p{L}|\d/u.test(part)) continue;
    // Un morceau trop court se colle au précédent ; un trop long est coupé à une virgule.
    if (out.length && part.length < 14 && !/[.!?。！？]$/.test(out[out.length - 1])) out[out.length - 1] += ` ${part}`;
    else if (part.length > 160) out.push(...part.split(/(?<=,) /).reduce<string[]>((acc, w) => (acc.length && acc[acc.length - 1].length + w.length < 150 ? ((acc[acc.length - 1] += ` ${w}`), acc) : [...acc, w]), []));
    else out.push(part);
  }
  return out;
}

// Chrome charge la liste des voix en différé : on la demande dès l'ouverture.
globalThis.speechSynthesis?.getVoices();

function utterance(text: string, lang: SpeechLang, slow: boolean) {
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang === 'fr' ? 'fr-FR' : lang === 'zh' ? 'zh-CN' : 'en-GB';
  const voice = pickVoice(speechSynthesis.getVoices(), navigator.onLine, lang);
  if (voice) u.voice = voice;
  u.rate = rate(lang, slow);
  return u;
}

/**
 * Lit la consigne (en français, ou en anglais pendant le cours d'anglais) puis, s'il y en a un, le mot ou la phrase en anglais.
 * Audio pré-généré s'il existe (npm run audio), sinon synthèse vocale du navigateur.
 */
export async function speak(text: string, english?: string, slow = false, lang: SpeechLang = 'fr') {
  manifest ??= fetch('/audio/manifest.json')
    .then((r) => (r.ok ? r.json() : {}))
    .catch(() => ({}));
  const file = (await manifest)[text];
  player?.pause();
  const voiced = english ? undefined : await recordedFile(lang, text);
  const synth = 'speechSynthesis' in window;
  if (synth) speechSynthesis.cancel();
  let played = false;
  if (voiced) {
    try {
      player = new Audio(voiced);
      quietFor(6000);
      await player.play();
      played = true;
    } catch {
      // fichier absent ou lecture refusée : voix du navigateur
    }
  }
  if (!played && file && !english && lang === 'fr') {
    try {
      await new Audio(`/audio/${file}`).play();
      played = true;
    } catch {
      // lecture refusée ou fichier absent : on tente la synthèse
    }
  }
  if (!synth || played) return;
  const queue = prepare(lang === 'fr' ? spoken(text) : text).map((piece) => utterance(piece, lang, slow));
  if (english) queue.push(...prepare(english).map((piece) => utterance(piece, 'en', slow)));
  // La musique se tait le temps de la lecture, avec une durée maximale au cas où la fin ne soit pas signalée.
  quietFor(Math.min(12_000, 1500 + queue.reduce((n, u) => n + u.text.length, 0) * 110));
  if (!queue.length) return;
  const last = queue[queue.length - 1];
  last.onend = last.onerror = () => quietFor(300);
  for (const u of queue) speechSynthesis.speak(u);
}
