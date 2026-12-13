/** Croissance de la mascotte et album : dérivés des étoiles, rien de plus à enregistrer. */
export const STAGES = [0, 3, 10, 25, 50];

export function stage(stars: number): number {
  return STAGES.filter((min) => stars >= min).length - 1;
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
