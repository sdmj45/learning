/** Petite musique composée pour l'application, jouée par le navigateur : aucun fichier à télécharger. */
interface Track {
  /** Une note par temps ; 0 = silence. */
  notes: number[];
  beat: number;
  wave: OscillatorType;
  volume: number;
}

/** Des airs différents, composés pour l'application : chaque niveau a le sien. */
export const TRACKS: Track[] = [
  // Promenade
  { notes: [523, 587, 659, 784, 880, 784, 659, 587, 523, 659, 784, 659, 587, 523, 440, 392], beat: 450, wave: 'triangle', volume: 0.035 },
  // Sautillant
  { notes: [392, 0, 523, 523, 659, 0, 523, 0, 440, 0, 587, 587, 698, 0, 587, 0], beat: 300, wave: 'square', volume: 0.012 },
  // Berceuse de la plage
  { notes: [659, 0, 587, 523, 0, 440, 523, 0, 587, 0, 523, 440, 0, 392, 440, 0], beat: 560, wave: 'sine', volume: 0.05 },
  // Montagne
  { notes: [294, 370, 440, 587, 440, 370, 330, 392, 494, 659, 494, 392, 370, 440, 554, 440], beat: 340, wave: 'triangle', volume: 0.035 },
  // Château
  { notes: [523, 523, 784, 784, 880, 880, 784, 0, 698, 698, 659, 659, 587, 587, 523, 0], beat: 420, wave: 'square', volume: 0.012 },
  // Espace
  { notes: [440, 659, 988, 0, 831, 659, 494, 0, 370, 554, 831, 0, 740, 554, 440, 0], beat: 480, wave: 'sine', volume: 0.05 }
];
const KEY = 'learnnest-music';

let audio: AudioContext | undefined;
let timer: ReturnType<typeof setInterval> | undefined;
let step = 0;
let track = TRACKS[0];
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
  osc.type = track.wave;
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
  const note = track.notes[step % track.notes.length];
  if (note) {
    tone(note, track.volume);
    if (step % 4 === 0) tone(note / 4, track.volume * 0.8);
  }
  step++;
}

function run() {
  clearInterval(timer);
  timer = setInterval(beat, track.beat);
}

/** Change d'air, par exemple quand l'enfant entre dans un autre niveau. */
export function setTrack(n: number) {
  const next = TRACKS[Math.max(0, n) % TRACKS.length];
  if (next === track) return;
  track = next;
  step = 0;
  if (timer) run();
}

/** À appeler après un premier geste : les navigateurs interdisent le son avant. */
export function startMusic() {
  if (!musicWanted()) return;
  try {
    audio ??= new AudioContext();
    void audio.resume();
    if (!timer) run();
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
