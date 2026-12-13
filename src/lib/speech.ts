import { quietFor } from './music';
let manifest: Promise<Record<string, string>> | null = null;

/** Voix françaises fiables, par ordre de préférence. */
const PREFERRED = ['Google français', 'Thomas', 'Marie', 'Amélie', 'Jacques'];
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
export const rate = (lang: 'fr' | 'en', slow: boolean) => (slow ? { fr: 0.7, en: 0.6 } : { fr: 0.95, en: 0.85 })[lang];

/** Voix haute qualité téléchargées sur l'appareil, les plus naturelles. */
const HIGH_QUALITY = /premium|enhanced|améliorée|supérieure/i;

/**
 * Choisit explicitement une voix : sur macOS, la voix par défaut de Chrome peut rester muette.
 */
export function pickVoice<V extends { name: string; lang: string; localService: boolean }>(
  voices: V[],
  online = true,
  lang: 'fr' | 'en' = 'fr'
): V | undefined {
  // Une voix distante ne fonctionne pas hors connexion.
  const french = voices.filter((v) => v.lang.replace('_', '-').startsWith(lang) && (online || v.localService));
  const best = french.find((v) => HIGH_QUALITY.test(v.name));
  if (best) return best;
  for (const name of lang === 'fr' ? PREFERRED : PREFERRED_EN) {
    const found = french.find((v) => v.name === name);
    if (found) return found;
  }
  return french.find((v) => v.localService && v.lang.replace('_', '-') === (lang === 'fr' ? 'fr-FR' : 'en-GB')) ?? french[0];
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

// Chrome charge la liste des voix en différé : on la demande dès l'ouverture.
globalThis.speechSynthesis?.getVoices();

function utterance(text: string, lang: 'fr' | 'en', slow: boolean) {
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang === 'fr' ? 'fr-FR' : 'en-GB';
  const voice = pickVoice(speechSynthesis.getVoices(), navigator.onLine, lang);
  if (voice) u.voice = voice;
  u.rate = rate(lang, slow);
  return u;
}

/**
 * Lit la consigne (en français, ou en anglais pendant le cours d'anglais) puis, s'il y en a un, le mot ou la phrase en anglais.
 * Audio pré-généré s'il existe (npm run audio), sinon synthèse vocale du navigateur.
 */
export async function speak(text: string, english?: string, slow = false, lang: 'fr' | 'en' = 'fr') {
  manifest ??= fetch('/audio/manifest.json')
    .then((r) => (r.ok ? r.json() : {}))
    .catch(() => ({}));
  const file = (await manifest)[text];
  const synth = 'speechSynthesis' in window;
  if (synth) speechSynthesis.cancel();
  let played = false;
  if (file && !english && lang === 'fr') {
    try {
      await new Audio(`/audio/${file}`).play();
      played = true;
    } catch {
      // lecture refusée ou fichier absent : on tente la synthèse
    }
  }
  if (!synth || played) return;
  const queue = [utterance(lang === 'fr' ? spoken(text) : text, lang, slow)];
  if (english) queue.push(utterance(english.replace('___', '...'), 'en', slow));
  // La musique se tait le temps de la lecture, avec une durée maximale au cas où la fin ne soit pas signalée.
  quietFor(Math.min(12_000, 1500 + queue.reduce((n, u) => n + u.text.length, 0) * 110));
  const last = queue[queue.length - 1];
  last.onend = last.onerror = () => quietFor(300);
  for (const u of queue) speechSynthesis.speak(u);
}
