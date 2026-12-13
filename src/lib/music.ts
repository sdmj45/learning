/** Petite musique composée pour l'application, jouée par le navigateur : aucun fichier à télécharger. */
const NOTES = [523, 587, 659, 784, 880, 784, 659, 587, 523, 659, 784, 659, 587, 523, 440, 392];
const BEAT_MS = 450;
const KEY = 'learnnest-music';

let audio: AudioContext | undefined;
let timer: ReturnType<typeof setInterval> | undefined;
let step = 0;
let held = false;
/** Fin prévue de la lecture à voix haute. L'état du navigateur peut rester bloqué : on ne s'y fie pas. */
let quietUntil = 0;

export const quietFor = (ms: number) => (quietUntil = Date.now() + ms);
export const isPlaying = () => !!timer && audio?.state === 'running';

export const musicWanted = () => globalThis.localStorage?.getItem(KEY) !== 'off';

function tone(frequency: number, volume: number) {
  const start = audio!.currentTime;
  const gain = audio!.createGain();
  const osc = audio!.createOscillator();
  osc.type = 'triangle';
  osc.frequency.value = frequency;
  gain.gain.setValueAtTime(0.001, start);
  gain.gain.linearRampToValueAtTime(volume, start + 0.05);
  gain.gain.exponentialRampToValueAtTime(0.001, start + 0.55);
  osc.connect(gain).connect(audio!.destination);
  osc.start(start);
  osc.stop(start + 0.6);
}

function beat() {
  // Silence pendant la lecture à voix haute et quand l'écran est caché.
  if (held || document.visibilityState !== 'visible' || Date.now() < quietUntil) return;
  // Sur tablette, la voix peut suspendre le son : on le relance.
  if (audio!.state !== 'running') void audio!.resume();
  tone(NOTES[step % NOTES.length], 0.035);
  if (step % 4 === 0) tone(NOTES[step % NOTES.length] / 4, 0.03);
  step++;
}

/** À appeler après un premier geste : les navigateurs interdisent le son avant. */
export function startMusic() {
  if (!musicWanted()) return;
  try {
    audio ??= new AudioContext();
    void audio.resume();
    timer ??= setInterval(beat, BEAT_MS);
  } catch {
    // pas de son disponible : sans conséquence
  }
}

export function setMusic(on: boolean) {
  localStorage.setItem(KEY, on ? 'on' : 'off');
  if (on) return startMusic();
  clearInterval(timer);
  timer = undefined;
}

/** Coupe provisoirement la musique, par exemple pendant la pause. */
export const holdMusic = (value: boolean) => (held = value);
