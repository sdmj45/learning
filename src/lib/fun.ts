/** Niveaux de la mascotte et album : dérivés des étoiles, rien de plus à enregistrer. */
const FIRST_LEVELS = [0, 3, 8, 15, 25, 35, 50, 65, 80, 100];
/** Au-delà, un niveau toutes les 25 étoiles, sans limite. */
const LEVEL_STEP = 25;

/** Étoiles nécessaires pour atteindre un niveau (le premier est le niveau 0 : l'œuf). */
export function levelStars(level: number): number {
  const last = FIRST_LEVELS.length - 1;
  return level <= last ? FIRST_LEVELS[level] : FIRST_LEVELS[last] + (level - last) * LEVEL_STEP;
}

export function level(stars: number): number {
  let n = 0;
  while (stars >= levelStars(n + 1)) n++;
  return n;
}

export const STICKERS = ['🦊', '🐼', '🦁', '🐙', '🦄', '🐳', '🦖', '🐝', '🦋', '🐧', '🦉', '🐢', '🚀', '🛸', '🌈', '🌋', '🏰', '🎈', '🎸', '⚽', '🍓', '🍉', '👑', '💎'];
export const STARS_PER_STICKER = 2;

export const stickerCount = (stars: number) => Math.min(STICKERS.length, Math.floor(stars / STARS_PER_STICKER));

let audio: AudioContext | undefined;

/** Petit carillon de réussite, synthétisé : aucun fichier à charger. */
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
