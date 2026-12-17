/**
 * Souvenirs de Mimi : un nouveau cadeau tous les 25 ⭐ gagnés, sans fin. Rien à acheter, rien à stocker : tout se déduit des étoiles.
 * Quand la liste a fait le tour, elle recommence en « édition » suivante (teinte différente).
 */
export const SOUVENIR_EVERY = 25;
export const SOUVENIR_POOL = ['home-bed', 'home-plant', 'home-sofa', 'home-picture', 'home-books', 'home-piano', 'home-mirror', 'home-fountain', 'home-carousel', 'home-pool', 'home-wheel', 'home-castle',
  ...['spring', 'summer', 'autumn', 'winter'].flatMap((season) => [1, 2, 3, 4, 5, 6].map((n) => `souv-${season}-0${n}`))
];
export const souvenirCount = (stars: number) => Math.floor(Math.max(0, stars) / SOUVENIR_EVERY);
export const nextSouvenirIn = (stars: number) => SOUVENIR_EVERY - (Math.max(0, stars) % SOUVENIR_EVERY);
export interface Souvenir { n: number; id: string; edition: number; filter: string }
/** Le souvenir numéro n (à partir de 1). */
export const souvenir = (n: number): Souvenir => {
  const edition = Math.floor((n - 1) / SOUVENIR_POOL.length) + 1;
  return { n, id: SOUVENIR_POOL[(n - 1) % SOUVENIR_POOL.length], edition, filter: edition > 1 ? `hue-rotate(${((edition - 1) * 70) % 360}deg)` : 'none' };
};
