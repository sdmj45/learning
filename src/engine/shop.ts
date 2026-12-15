/** Boutique d'accessoires : les étoiles gagnées s'échangent contre des objets que Couyaya porte. Tout est dérivé : les étoiles gagnées ne baissent jamais, seul le solde disponible diminue. */
export type Slot = 'head' | 'face' | 'neck' | 'back';
export interface Accessory {
  id: string;
  slot: Slot;
  price: number;
  /** Hauteur / largeur de l'image. */
  aspect: number;
  /** Variante de luxe : même dessin qu'un objet de base, teinte différente. */
  base?: string;
  filter?: string;
}

/** Prix en étoiles : une étoile = une question différente réussie, donc impossible à « farmer » en refaisant les mêmes exercices. */
export const CATALOG: Accessory[] = [
  { id: 'glasses-star', slot: 'face', price: 15, aspect: 108 / 256 },
  { id: 'bowtie', slot: 'neck', price: 20, aspect: 180 / 256 },
  { id: 'headphones', slot: 'head', price: 30, aspect: 256 / 251 },
  { id: 'backpack', slot: 'back', price: 40, aspect: 256 / 218 },
  { id: 'hat-pirate', slot: 'head', price: 50, aspect: 150 / 256 },
  { id: 'hat-wizard', slot: 'head', price: 60, aspect: 251 / 256 },
  // Objets de luxe : prix croissants pour les enfants qui ont beaucoup d'étoiles.
  { id: 'glasses-gold', base: 'glasses-star', filter: 'hue-rotate(-35deg) saturate(1.7) brightness(1.1)', slot: 'face', price: 100, aspect: 108 / 256 },
  { id: 'bowtie-night', base: 'bowtie', filter: 'hue-rotate(150deg) saturate(1.3)', slot: 'neck', price: 150, aspect: 180 / 256 },
  { id: 'headphones-rainbow', base: 'headphones', filter: 'hue-rotate(95deg) saturate(1.6)', slot: 'head', price: 250, aspect: 256 / 251 },
  { id: 'backpack-royal', base: 'backpack', filter: 'hue-rotate(190deg) saturate(1.4)', slot: 'back', price: 400, aspect: 256 / 218 },
  { id: 'hat-pirate-gold', base: 'hat-pirate', filter: 'sepia(1) saturate(3.2) hue-rotate(-12deg) brightness(1.15)', slot: 'head', price: 600, aspect: 150 / 256 },
  { id: 'hat-galaxy', base: 'hat-wizard', filter: 'hue-rotate(125deg) saturate(1.8) brightness(0.85)', slot: 'head', price: 1000, aspect: 251 / 256 }
];
export const accessory = (id: string) => CATALOG.find((a) => a.id === id);

export const spent = (owned: string[]) => owned.reduce((sum, id) => sum + (accessory(id)?.price ?? 0), 0);
/** Étoiles disponibles : gagnées moins dépensées. */
export const balance = (earned: number, owned: string[]) => Math.max(0, earned - spent(owned));

export function canBuy(id: string, earned: number, owned: string[]): boolean {
  const item = accessory(id);
  return !!item && !owned.includes(id) && balance(earned, owned) >= item.price;
}

export function buy(id: string, earned: number, owned: string[]): string[] {
  return canBuy(id, earned, owned) ? [...owned, id] : owned;
}

/** Porter ou retirer : un seul objet par emplacement (un chapeau remplace l'autre). Un objet non possédé est ignoré. */
export function toggleWorn(id: string, owned: string[], worn: string[]): string[] {
  const item = accessory(id);
  if (!item || !owned.includes(id)) return worn;
  if (worn.includes(id)) return worn.filter((w) => w !== id);
  return [...worn.filter((w) => accessory(w)?.slot !== item.slot), id];
}

/** Objets réellement portés (possédés, connus), pour afficher sans risque des données anciennes ou modifiées. */
export const wornNow = (owned: string[] = [], worn: string[] = []) => worn.filter((id) => owned.includes(id) && accessory(id));

/** Repères du visage sur chaque image de croissance (1 à 7), en fraction de l'image : centre des yeux, largeur de la tête, écart entre les yeux. */
export const ANCHORS: Record<number, { ex: number; ey: number; hw: number; sp: number }> = {
  1: { ex: 0.525, ey: 0.338, hw: 0.410, sp: 0.140 },
  2: { ex: 0.519, ey: 0.338, hw: 0.406, sp: 0.138 },
  3: { ex: 0.503, ey: 0.318, hw: 0.371, sp: 0.160 },
  4: { ex: 0.470, ey: 0.320, hw: 0.400, sp: 0.167 },
  5: { ex: 0.515, ey: 0.331, hw: 0.396, sp: 0.151 },
  6: { ex: 0.523, ey: 0.367, hw: 0.414, sp: 0.135 },
  7: { ex: 0.524, ey: 0.359, hw: 0.398, sp: 0.133 }
};

export interface Placement {
  left: number;
  top: number;
  width: number;
  /** Dessiné derrière la mascotte. */
  behind?: boolean;
  /** Image à afficher (acc-<art>.webp) et teinte éventuelle. */
  art: string;
  filter?: string;
}

/** Position (en % de l'image) d'un accessoire sur l'image de croissance `stage` (1 à 7). */
export function placement(id: string, stage: number): Placement | undefined {
  const item = accessory(id);
  const a = ANCHORS[stage];
  if (!item || !a) return undefined;
  const at = (width: number, cx: number, cy: number, behind = false): Placement => ({
    width: width * 100,
    left: (cx - width / 2) * 100,
    top: (cy - (width * item.aspect) / 2) * 100,
    behind,
    art: item.base ?? item.id,
    filter: item.filter
  });
  switch (item.base ?? id) {
    case 'glasses-star': return at(a.sp * 2.3, a.ex, a.ey);
    case 'bowtie': return at(a.hw * 0.5, a.ex, a.ey + a.hw * 0.6);
    case 'headphones': {
      const w = a.hw * 1.2;
      return at(w, a.ex, a.ey + a.hw * 0.02 - w * item.aspect * 0.18);
    }
    case 'hat-pirate': {
      const w = a.hw * 1.12;
      return at(w, a.ex, a.ey - a.hw * 0.3 - (w * item.aspect) / 2);
    }
    case 'hat-wizard': {
      const w = a.hw * 0.95;
      return at(w, a.ex, a.ey - a.hw * 0.28 - (w * item.aspect) / 2);
    }
    case 'backpack': return at(a.hw * 0.46, a.ex + a.hw * 0.46, a.ey + a.hw * 0.95, true);
  }
}
