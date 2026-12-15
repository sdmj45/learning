/** Niveaux de la mascotte et album : dérivés du score et des étoiles, rien de plus à enregistrer. */
const FIRST_LEVELS = [0, 30, 80, 150, 250, 350, 500, 650, 800, 1000];
/** Au-delà, un niveau tous les 250 points, sans limite. */
const LEVEL_STEP = 250;

/** Points nécessaires pour atteindre un niveau (le niveau 0 est l'œuf). */
export function levelPoints(level: number): number {
  const last = FIRST_LEVELS.length - 1;
  return level <= last ? FIRST_LEVELS[level] : FIRST_LEVELS[last] + (level - last) * LEVEL_STEP;
}

/**
 * Taille de Couyaya selon son niveau : minuscule à l'éclosion, elle grandit sans cesse (plafond 1,6) ; jamais plus petite qu'au niveau précédent.
 * Les niveaux 7 et plus gardent l'ancienne courbe de départ, puis continuent de grandir un peu à chaque niveau.
 */
export function growth(level: number): number {
  if (level < 7) return 0.7 + (0.475 / 7) * Math.max(0, level);
  return Math.min(1.6, 1.175 + (level - 7) * 0.02);
}
/** Palier visuel au-delà de la couronne : 0 aucun, 1 lueur dorée, 2 étincelles, 3 lueur arc-en-ciel. */
export const tierOf = (level: number) => (level >= 20 ? 3 : level >= 15 ? 2 : level >= 10 ? 1 : 0);

export function level(points: number): number {
  let n = 0;
  while (points >= levelPoints(n + 1)) n++;
  return n;
}

export const STICKERS = ['🦊', '🐼', '🦁', '🐙', '🦄', '🐳', '🦖', '🐝', '🦋', '🐧', '🦉', '🐢', '🚀', '🛸', '🌈', '🌋', '🏰', '🎈', '🎸', '⚽', '🍓', '🍉', '👑', '💎'];
export const STARS_PER_STICKER = 2;

export const stickerCount = (stars: number) => Math.min(STICKERS.length, Math.floor(stars / STARS_PER_STICKER));

let audio: AudioContext | undefined;

/** Petit carillon de réussite, synthétisé : aucun fichier à charger. */
/** Deux notes douces qui descendent : « pas encore », sans gronder. */
export function oops() {
  try {
    audio ??= new AudioContext();
    void audio.resume();
    [330, 247].forEach((frequency, i) => {
      const start = audio!.currentTime + i * 0.18;
      const gain = audio!.createGain();
      const tone = audio!.createOscillator();
      tone.type = 'sine';
      tone.frequency.value = frequency;
      gain.gain.setValueAtTime(0.18, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.35);
      tone.connect(gain).connect(audio!.destination);
      tone.start(start);
      tone.stop(start + 0.4);
    });
  } catch {
    // pas de son disponible : sans conséquence
  }
}

/** Fanfare de victoire : une montée, un accord final et des applaudissements. */
export function fanfare() {
  try {
    audio ??= new AudioContext();
    void audio.resume();
    const now = audio.currentTime;
    const play = (frequency: number, at: number, length: number, volume: number, type: OscillatorType = 'triangle') => {
      const gain = audio!.createGain();
      const tone = audio!.createOscillator();
      tone.type = type;
      tone.frequency.value = frequency;
      gain.gain.setValueAtTime(0.001, now + at);
      gain.gain.linearRampToValueAtTime(volume, now + at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + at + length);
      tone.connect(gain).connect(audio!.destination);
      tone.start(now + at);
      tone.stop(now + at + length + 0.05);
    };
    [523, 523, 523, 659, 784, 659, 784].forEach((f, i) => play(f, i * 0.16, 0.22, 0.2, 'square'));
    [523, 659, 784, 1047].forEach((f) => play(f, 1.2, 1.6, 0.14));
    // Applaudissements : de brefs souffles de bruit, au hasard.
    const noise = audio.createBuffer(1, Math.floor(audio.sampleRate * 0.03), audio.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    for (let i = 0; i < 70; i++) {
      const clap = audio.createBufferSource();
      const gain = audio.createGain();
      clap.buffer = noise;
      gain.gain.value = 0.05 + Math.random() * 0.08;
      clap.connect(gain).connect(audio.destination);
      clap.start(now + 1.2 + Math.random() * 2);
    }
  } catch {
    // pas de son disponible : sans conséquence
  }
}

/** Deux « ding-dong » doux : la pause approche. */
export function bell() {
  try {
    audio ??= new AudioContext();
    void audio.resume();
    [880, 660, 880, 660].forEach((frequency, i) => {
      const start = audio!.currentTime + i * 0.35;
      const gain = audio!.createGain();
      const tone = audio!.createOscillator();
      tone.type = 'sine';
      tone.frequency.value = frequency;
      gain.gain.setValueAtTime(0.25, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.5);
      tone.connect(gain).connect(audio!.destination);
      tone.start(start);
      tone.stop(start + 0.55);
    });
  } catch {
    // pas de son disponible : sans conséquence
  }
}

export function chime() {
  try {
    audio ??= new AudioContext();
    void audio.resume();
    [523, 659, 784].forEach((frequency, i) => {
      const start = audio!.currentTime + i * 0.09;
      const gain = audio!.createGain();
      const tone = audio!.createOscillator();
      tone.frequency.value = frequency;
      gain.gain.setValueAtTime(0.15, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.3);
      tone.connect(gain).connect(audio!.destination);
      tone.start(start);
      tone.stop(start + 0.3);
    });
  } catch {
    // pas de son disponible : la réussite reste visible
  }
}

/** Bruitages de bonne réponse à choisir à la boutique, synthétisés comme le reste. */
export function playSfx(id: string | undefined) {
  if (!id) return chime();
  try {
    audio ??= new AudioContext();
    void audio.resume();
    const note = (frequency: number, at: number, length: number, type: OscillatorType = 'sine', volume = 0.2, slideTo?: number) => {
      const start = audio!.currentTime + at;
      const gain = audio!.createGain();
      const tone = audio!.createOscillator();
      tone.type = type;
      tone.frequency.setValueAtTime(frequency, start);
      if (slideTo) tone.frequency.exponentialRampToValueAtTime(slideTo, start + length);
      gain.gain.setValueAtTime(volume, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + length);
      tone.connect(gain).connect(audio!.destination);
      tone.start(start);
      tone.stop(start + length + 0.05);
    };
    if (id === 'sfx-bell') [1319, 1760].forEach((f, i) => note(f, i * 0.12, 0.7, 'sine', 0.16));
    else if (id === 'sfx-duck') [0, 0.22].forEach((at) => note(520, at, 0.18, 'sawtooth', 0.12, 330));
    else if (id === 'sfx-firework') {
      note(300, 0, 0.35, 'sine', 0.15, 1400);
      [0.4, 0.46, 0.52].forEach((at, i) => note(1800 - i * 300, at, 0.25, 'triangle', 0.1, 400));
    } else if (id === 'sfx-magic') [523, 659, 784, 1047, 1319].forEach((f, i) => note(f, i * 0.07, 0.45, 'triangle', 0.12));
    else chime();
  } catch {
    // pas de son disponible : sans conséquence
  }
}
