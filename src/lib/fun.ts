/** Niveaux de la mascotte et album : dérivés du score et des étoiles, rien de plus à enregistrer. */
const FIRST_LEVELS = [0, 30, 80, 150, 250, 350, 500, 650, 800, 1000];
/** Au-delà, un niveau tous les 250 points, sans limite. */
const LEVEL_STEP = 250;

/** Points nécessaires pour atteindre un niveau (le niveau 0 est l'œuf). */
export function levelPoints(level: number): number {
  const last = FIRST_LEVELS.length - 1;
  return level <= last ? FIRST_LEVELS[level] : FIRST_LEVELS[last] + (level - last) * LEVEL_STEP;
}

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
