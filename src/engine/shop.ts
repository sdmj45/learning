/** Boutique : les étoiles gagnées s'échangent contre des objets (habits, auras, décors, collection). Tout est dérivé : les étoiles gagnées ne baissent jamais, seul le solde disponible diminue. */
export type Slot = 'head' | 'face' | 'neck' | 'back' | 'aura' | 'scene' | 'pet' | 'music' | 'sfx' | 'fx' | 'theme' | 'move' | 'frame' | 'none';
export type Kind = 'gear' | 'aura' | 'scene' | 'collect' | 'chest' | 'pet' | 'music' | 'sfx' | 'fx' | 'theme' | 'move' | 'frame' | 'home' | 'room' | 'giftsent' | 'castle' | 'deco';
export interface Accessory {
  id: string;
  kind: Kind;
  slot: Slot;
  price: number;
  /** Hauteur / largeur de l'image (habits). */
  aspect: number;
  /** Variante de luxe : même dessin qu'un objet de base, teinte différente. */
  base?: string;
  filter?: string;
  /** Aura : couleur de la lueur ; décor : fond ; collection : émoji. */
  glow?: string;
  bg?: string;
  emoji?: string;
  /** Image 3D dans static/clay (sans extension) : remplace l'émoji ou le dégradé quand elle existe. */
  img?: string;
  /** Aura animée (arc-en-ciel). */
  spin?: boolean;
  /** Objet de saison : on ne peut l'acheter qu'à cette saison (gardé pour toujours ensuite). */
  season?: Season;
}
export type Season = 'winter' | 'spring' | 'summer' | 'autumn';

const gear = (id: string, slot: Slot, price: number, aspect: number, base?: string, filter?: string): Accessory => ({ id, kind: 'gear', slot, price, aspect, base, filter });
const aura = (id: string, price: number, glow: string, spin = false): Accessory => ({ id, kind: 'aura', slot: 'aura', price, aspect: 1, glow, spin });
const scene = (id: string, price: number, bg: string): Accessory => ({ id, kind: 'scene', slot: 'scene', price, aspect: 1, bg });
const pet = (id: string, price: number, img: string, aspect: number): Accessory => ({ id, kind: 'pet', slot: 'pet', price, aspect, emoji: img });
const seasonal = (a: Accessory, season: Season): Accessory => ({ ...a, season });
/** Objets qui ne s'habillent pas mais se choisissent : musique, bruitage, effet de réussite, thème de carte, mouvement, cadre. */
const pick = (kind: 'music' | 'sfx' | 'fx' | 'theme' | 'move' | 'frame', id: string, price: number, emoji: string, bg?: string): Accessory => ({ id, kind, slot: kind, price, aspect: 1, emoji, bg });
const home = (id: string, price: number, emoji: string): Accessory => ({ id, kind: 'home', slot: 'none', price, aspect: 1, emoji });
const collect = (id: string, price: number, emoji: string): Accessory => ({ id, kind: 'collect', slot: 'none', price, aspect: 1, emoji });

/** Prix en étoiles : une étoile = une question différente réussie, donc impossible à « farmer » en refaisant les mêmes exercices. */
const BASE: Accessory[] = [
  gear('glasses-star', 'face', 60, 108 / 256),
  gear('bowtie', 'neck', 80, 180 / 256),
  gear('headphones', 'head', 120, 256 / 251),
  gear('backpack', 'back', 160, 256 / 218),
  gear('hat-pirate', 'head', 200, 150 / 256),
  gear('hat-wizard', 'head', 250, 251 / 256),
  // Objets de luxe : variantes teintées des habits de base.
  gear('glasses-gold', 'face', 400, 108 / 256, 'glasses-star', 'hue-rotate(-35deg) saturate(1.7) brightness(1.1)'),
  gear('bowtie-night', 'neck', 500, 180 / 256, 'bowtie', 'hue-rotate(150deg) saturate(1.3)'),
  gear('headphones-rainbow', 'head', 700, 256 / 251, 'headphones', 'hue-rotate(95deg) saturate(1.6)'),
  gear('backpack-royal', 'back', 900, 256 / 218, 'backpack', 'hue-rotate(190deg) saturate(1.4)'),
  gear('hat-pirate-gold', 'head', 1500, 150 / 256, 'hat-pirate', 'sepia(1) saturate(3.2) hue-rotate(-12deg) brightness(1.15)'),
  gear('hat-galaxy', 'head', 2500, 251 / 256, 'hat-wizard', 'hue-rotate(125deg) saturate(1.8) brightness(0.85)'),
  gear('glasses-diamond', 'face', 4000, 108 / 256, 'glasses-star', 'hue-rotate(150deg) saturate(2) brightness(1.3)'),
  gear('hat-legend', 'head', 8000, 251 / 256, 'hat-wizard', 'sepia(1) saturate(4) hue-rotate(-20deg) brightness(1.25)'),
  gear('crown-diamond', 'head', 12000, 223 / 300),
  // Dans le dos : ailes de cristal et cape étoilée (se portent derrière Couyaya).
  gear('wings-gem', 'back', 5500, 0.748),
  gear('cape-stars', 'back', 4800, 0.768),
  // Compagnon : un ami qui se tient à côté de Couyaya.
  pet('pet-dragon', 6000, 'pet-dragon', 360 / 306),
  pet('pet-mount', 8000, 'pet-mount', 1),
  pet('pet-throne', 10000, 'pet-throne', 1),
  // Auras : une lueur autour de Couyaya.
  aura('aura-sun', 300, '#ffd23f'),
  aura('aura-ice', 600, '#6fd3ff'),
  aura('aura-fire', 1000, '#ff6a2e'),
  aura('aura-rainbow', 2000, '#ff5fa2', true),
  aura('aura-galaxy', 4000, '#8a5cff'),
  aura('aura-legend', 9000, '#fff3a0', true),
  // Décors : le fond derrière Couyaya.
  scene('scene-meadow', 180, 'radial-gradient(circle at 50% 70%, #b7f0a0, #6fcf7a 70%)'),
  scene('scene-sunset', 350, 'radial-gradient(circle at 50% 80%, #ffd27a, #ff8a65 70%)'),
  scene('scene-night', 550, 'radial-gradient(circle at 50% 40%, #4b4f9c, #1b1f4a 75%)'),
  scene('scene-candy', 900, 'radial-gradient(circle at 50% 50%, #ffd1ec, #c9a6ff 75%)'),
  scene('scene-ocean', 1400, 'radial-gradient(circle at 50% 35%, #9be7ff, #1f7ac9 78%)'),
  scene('scene-magic-castle', 5000, 'url(/clay/scene-magic-castle.webp) center / cover'),
  scene('scene-castle', 3000, 'radial-gradient(circle at 50% 40%, #fff2b8, #d99bff 55%, #5d6bd6 90%)'),
  scene('scene-cosmos', 6000, 'radial-gradient(circle at 30% 30%, #7b3fe4, #1a0b3d 70%)'),
  // Musiques de fond : de nouveaux airs pour la touche 🎵.
  pick('music', 'music-lofi', 300, '🎹'),
  pick('music', 'music-disco', 600, '🪩'),
  pick('music', 'music-jazz', 1200, '🎷'),
  pick('music', 'music-adventure', 2500, '🗺️'),
  pick('music', 'music-cosmos', 4500, '🌌'),
  // Bruitages de bonne réponse.
  pick('sfx', 'sfx-bell', 150, '🔔'),
  pick('sfx', 'sfx-duck', 250, '🦆'),
  pick('sfx', 'sfx-firework', 800, '🎆'),
  pick('sfx', 'sfx-magic', 1800, '🪄'),
  // Effets visuels de bonne réponse.
  pick('fx', 'fx-stars', 200, '✨'),
  pick('fx', 'fx-rainbow', 500, '🌈'),
  pick('fx', 'fx-fireworks', 1200, '🎇'),
  pick('fx', 'fx-hearts', 2000, '💖'),
  // Thèmes de la carte des îles.
  pick('theme', 'theme-night', 500, '🌙', 'linear-gradient(135deg, #1b1f4a, #4b4f9c)'),
  pick('theme', 'theme-ice', 900, '❄️', 'linear-gradient(135deg, #bfe9ff, #ffffff)'),
  pick('theme', 'theme-candy', 1500, '🍭', 'linear-gradient(135deg, #ffd1ec, #c9a6ff)'),
  pick('theme', 'theme-gold', 6000, '🏅', 'linear-gradient(135deg, #fff3a8, #f0a81c)'),
  // Mouvements de Couyaya : on le touche sur l'accueil pour le voir.
  pick('move', 'move-dance', 250, '💃'),
  pick('move', 'move-flip', 450, '🤸'),
  pick('move', 'move-spin', 900, '🌀'),
  pick('move', 'move-jump', 1800, '🚀'),
  // Cadres du portrait de Couyaya.
  pick('frame', 'frame-bronze', 120, '🥉', 'linear-gradient(135deg, #d9915a, #8c5527)'),
  pick('frame', 'frame-silver', 400, '🥈', 'linear-gradient(135deg, #f2f4f8, #9aa7b5)'),
  pick('frame', 'frame-gold', 1000, '🥇', 'linear-gradient(135deg, #ffe27a, #e0a100)'),
  pick('frame', 'frame-rainbow', 2500, '🌈', 'linear-gradient(135deg, #ff5f6d, #ffc371, #7bd88f, #5fb3ff, #b07bff)'),
  pick('frame', 'frame-diamond', 7000, '💎', 'linear-gradient(135deg, #bff4ff, #ffffff, #7fd0ff)'),
  // Meubles de la maison de Couyaya.
  home('home-bed', 120, '🛏️'),
  home('home-plant', 150, '🪴'),
  home('home-sofa', 200, '🛋️'),
  home('home-picture', 260, '🖼️'),
  home('home-books', 320, '📚'),
  home('home-piano', 600, '🎹'),
  home('home-mirror', 700, '🪞'),
  home('home-fountain', 1500, '⛲'),
  home('home-carousel', 2800, '🎠'),
  home('home-pool', 4000, '🏊'),
  home('home-wheel', 6500, '🎡'),
  home('home-castle', 9000, '🏯'),
  // Objets de saison : une rotation au fil de l'année, à saisir pendant leur saison.
  seasonal(scene('scene-snow', 450, 'radial-gradient(circle at 50% 30%, #ffffff, #bfe3ff 70%)'), 'winter'),
  seasonal(aura('aura-frost', 700, '#bfe9ff'), 'winter'),
  seasonal(scene('scene-spring', 450, 'radial-gradient(circle at 50% 70%, #ffe3f1, #a9e8a0 75%)'), 'spring'),
  seasonal(aura('aura-blossom', 700, '#ff9ccf'), 'spring'),
  seasonal(scene('scene-beach', 450, 'radial-gradient(circle at 50% 80%, #ffe9a8, #62d1ff 75%)'), 'summer'),
  seasonal(aura('aura-sunny', 700, '#ffc83d'), 'summer'),
  seasonal(scene('scene-autumn', 450, 'radial-gradient(circle at 50% 60%, #ffd08a, #c8662e 78%)'), 'autumn'),
  seasonal(aura('aura-leaf', 700, '#ff8a3d'), 'autumn'),
  // Collection : des trésors à garder.
  collect('toy-bear', 100, '🧸'),
  collect('toy-kite', 150, '🪁'),
  collect('toy-palette', 220, '🎨'),
  collect('toy-rocket', 400, '🚀'),
  collect('toy-unicorn', 650, '🦄'),
  collect('toy-dragon', 1000, '🐉'),
  collect('toy-castle', 1600, '🏰'),
  collect('toy-rainbow', 2200, '🌈'),
  collect('toy-crown', 3500, '👑'),
  collect('toy-trophy', 5000, '🏆'),
  collect('toy-diamond', 7000, '💎'),
  collect('toy-world-star', 10000, '🌟')
];

/** Images 3D de Muse (static/clay) : seul l'id change, le reste de l'objet est inchangé. */
const IMAGES: Record<string, string> = {
  'fx-stars': 'fx-stars', 'fx-rainbow': 'fx-rainbow', 'fx-fireworks': 'fx-fireworks', 'fx-hearts': 'fx-hearts',
  'frame-bronze': 'frame-bronze', 'frame-silver': 'frame-silver', 'frame-gold': 'frame-gold', 'frame-rainbow': 'frame-rainbow', 'frame-diamond': 'frame-diamond',
  'theme-night': 'map-night', 'theme-ice': 'map-ice', 'theme-candy': 'map-candy', 'theme-gold': 'map-gold',
  'scene-snow': 'scene-winter', 'scene-spring': 'scene-spring', 'scene-beach': 'scene-summer', 'scene-autumn': 'scene-autumn',
  'aura-frost': 'aura-winter', 'aura-blossom': 'aura-spring', 'aura-sunny': 'aura-summer', 'aura-leaf': 'aura-autumn'
};
export const CATALOG: Accessory[] = BASE.map((a) => {
  const img = IMAGES[a.id] ?? (a.kind === 'home' ? a.id : undefined);
  if (!img) return a;
  // Un décor ou un thème prend l'image en fond ; les autres la gardent dans `img`.
  return a.kind === 'scene' || a.kind === 'theme' ? { ...a, img, bg: `url(/clay/${img}.webp) center / cover` } : { ...a, img };
});

/** Coffre surprise : on peut en acheter autant qu'on veut ; chaque coffre contient un trésor. */
export const CHEST_PRICE = 250;
export const GIFTS = ['🧁', '🎈', '🪀', '🎲', '🧩', '🎻', '🛼', '🦋', '🐠', '🍭', '🪅', '🎠', '🦖', '🐼', '🦁', '🐙', '🌻', '🍀', '🎸', '⚽'];
export const isChest = (id: string) => id.startsWith('chest:');
export const chestsOf = (owned: string[]) => owned.filter(isChest);
export const nextChest = (owned: string[]) => `chest:${chestsOf(owned).length + 1}`;
/** Contenu d'un coffre, toujours le même pour un numéro donné. */
export const gift = (id: string) => GIFTS[(Number(id.slice(6)) * 7 + 3) % GIFTS.length];

/** Saison d'une date (hémisphère nord). */
export const seasonOf = (date: Date): Season => [ 'winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter' ][date.getMonth()] as Season;
/** Un objet de saison n'est proposé qu'à sa saison, sauf s'il est déjà possédé. */
export const available = (item: Accessory, owned: string[], date = new Date()) => !item.season || item.season === seasonOf(date) || owned.includes(item.id);

/** Essayer un objet sans l'acheter : il remplace l'objet porté au même emplacement. */
export function tryOn(id: string, worn: string[]): string[] {
  const item = accessory(id);
  if (!item || item.slot === 'none') return worn;
  return [...worn.filter((w) => accessory(w)?.slot !== item.slot), id];
}

/** Défis de collection : réunir tout un ensemble donne un titre. */
export interface CollectionSet { id: string; items: string[] }
export const SETS: CollectionSet[] = [
  { id: 'explorer', items: ['glasses-star', 'backpack', 'hat-pirate', 'scene-meadow'] },
  { id: 'wizard', items: ['hat-wizard', 'aura-galaxy', 'scene-night', 'toy-unicorn'] },
  { id: 'rainbow', items: ['headphones-rainbow', 'aura-rainbow', 'toy-rainbow', 'bowtie-night'] },
  { id: 'cloudking', items: ['crown-diamond', 'pet-dragon', 'scene-magic-castle'] },
  { id: 'collector', items: CATALOG.filter((a) => a.kind === 'collect').map((a) => a.id) }
];
export const setProgress = (set: CollectionSet, owned: string[]) => set.items.filter((id) => owned.includes(id)).length;
export const titlesOf = (owned: string[]) => SETS.filter((s) => setProgress(s, owned) === s.items.length).map((s) => s.id);
/** Avancement global de la collection : objets possédés sur objets du catalogue. */
export const collectionCount = (owned: string[]) => CATALOG.filter((a) => owned.includes(a.id)).length;

/** Applique une tenue enregistrée : seuls les objets encore possédés sont portés, un par emplacement. */
export function applyOutfit(outfit: string[], owned: string[]): string[] {
  return outfit.reduce<string[]>((acc, id) => (owned.includes(id) ? tryOn(id, acc) : acc), []);
}

/** Rareté d'après le prix : plus c'est cher, plus c'est brillant. */
export const rarity = (price: number): 'common' | 'rare' | 'epic' | 'legendary' => (price < 200 ? 'common' : price < 1000 ? 'rare' : price < 4000 ? 'epic' : 'legendary');

/** Prix payés avant l'augmentation des tarifs : les objets déjà achetés ne changent pas le solde. */
const LEGACY: Record<string, number> = {
  'glasses-star': 15, bowtie: 20, headphones: 30, backpack: 40, 'hat-pirate': 50, 'hat-wizard': 60,
  'glasses-gold': 100, 'bowtie-night': 150, 'headphones-rainbow': 250, 'backpack-royal': 400, 'hat-pirate-gold': 600, 'hat-galaxy': 1000
};
/** Agrandir la maison : une nouvelle pièce, toujours un peu plus chère (sans limite). */
export const isRoom = (id: string) => id.startsWith('room:');
export const roomsOf = (owned: string[]) => owned.filter(isRoom);
export const nextRoom = (owned: string[]) => `room:${roomsOf(owned).length + 2}`;
export const roomPrice = (id: string) => 300 + Number(id.slice(5)) * 150;
export const ROOM_ICONS = ['🛋️', '🍳', '🛁', '🎮', '📖', '🎨', '🧪', '🌳'];
/**
 * Château : on part d'un terrain nu, puis douze étapes, chacune avec son image plein décor (même parcelle : fondations, murs, charpente, tuiles, cabane, maison de pierre, tour, château, palais).
 * Les premières sont très bon marché (une séance suffit pour voir avancer), les dernières demandent des semaines. Les ids `castle:2` à `castle:5` sont ceux de l'ancienne version (maison de pierre → palais) : les achats déjà faits sont conservés.
 */
export interface BuildStep { id: string; price: number; img: string }
export const BUILD_STEPS: BuildStep[] = [
  { id: 'build:1', price: 5, img: 'stage-01-foundation' },
  { id: 'build:2', price: 8, img: 'stage-02-walls-low' },
  { id: 'build:3', price: 12, img: 'stage-03-walls-high' },
  { id: 'build:4', price: 18, img: 'stage-04-roof-frame' },
  { id: 'build:5', price: 25, img: 'stage-05-roof-tiles' },
  { id: 'build:6', price: 60, img: 'stage-06-finished-details' },
  { id: 'castle:2', price: 500, img: 'stage-07-stone-wing' },
  { id: 'build:7', price: 1000, img: 'stage-08-tower-base' },
  { id: 'castle:3', price: 2000, img: 'stage-09-tower-top' },
  { id: 'castle:4', price: 5000, img: 'stage-10-castle-flags' },
  { id: 'build:8', price: 7500, img: 'stage-11-palace-garden' },
  { id: 'castle:5', price: 10000, img: 'castle-5-palace' }
];
export const BUILD_COUNT = BUILD_STEPS.length;
/** Rang de la cabane terminée : les pièces et le jardin ne s'ouvrent qu'à partir de là. */
export const CABIN_STEP = 6;
/** Royaume sans fin : une fois le palais bâti, un nouveau terrain s'ouvre (château n°2, 3…), mêmes douze étapes, ids `k2:1`…`k2:12`, prix +30 % par château. */
export const kingdomId = (c: number, i: number) => `k${c}:${i}`;
const kParse = (id: string) => {
  const m = /^k(\d+):(\d+)$/.exec(id);
  return m ? { c: Number(m[1]), i: Number(m[2]) } : undefined;
};
export const kingdomPrice = (c: number, base: number) => Math.round((base * (1 + 0.3 * (c - 1))) / 5) * 5;
export const isCastle = (id: string) => id.startsWith('castle:') || id.startsWith('build:') || !!kParse(id);
export const buildStep = (id: string): BuildStep | undefined => {
  const k = kParse(id);
  if (k) {
    const b = k.c >= 2 && k.i >= 1 ? BUILD_STEPS[k.i - 1] : undefined;
    return b && { id, price: kingdomPrice(k.c, b.price), img: castleImg(k.c, k.i) };
  }
  return BUILD_STEPS.find((s) => s.id === id);
};
/** Étapes franchies (0 = terrain nu). Qui avait déjà une pièce, un décor ou une étape du château garde au moins la cabane. */
export const castleStep = (owned: string[]) => {
  let n = 0;
  BUILD_STEPS.forEach((s, i) => owned.includes(s.id) && (n = Math.max(n, i + 1)));
  return n < CABIN_STEP && owned.some((id) => isRoom(id) || decoOf(id)) ? CABIN_STEP : n;
};
/** Ancienne numérotation (1 cabane … 5 palais), utilisée pour ouvrir les décors. */
export const castleStage = (owned: string[]) => {
  const n = castleStep(owned);
  return 1 + ['castle:2', 'castle:3', 'castle:4', 'castle:5'].filter((id) => BUILD_STEPS.findIndex((s) => s.id === id) < n).length;
};
/** Apparence du château n°c : château 1 = images de base, puis automne, glace, bonbons (images `theme-<slug>-…`). */
export const CASTLE_THEMES = [
  { key: 'castle.theme.1', slug: '' },
  { key: 'castle.theme.2', slug: 'autumn' },
  { key: 'castle.theme.3', slug: 'ice' },
  { key: 'castle.theme.4', slug: 'candy' }
];
export const castleTheme = (c: number) => (c <= 1 ? CASTLE_THEMES[0] : CASTLE_THEMES[1 + ((c - 2) % 3)]);
/** Image (sans extension, dans static/castle) du château n°c à l'étape i (0 = terrain vide, 12 = palais). */
export const castleImg = (c: number, i: number) => {
  if (i <= 0) return 'card-castle-empty';
  if (c <= 1) return BUILD_STEPS[i - 1].img;
  const slug = castleTheme(c).slug;
  return i >= BUILD_COUNT ? `theme-${slug}-palace` : `theme-${slug}-stage-${String(i).padStart(2, '0')}`;
};
/** Châteaux terminés (le palais du premier, puis la douzième étape de chacun des suivants). */
export const castlesBuilt = (owned: string[]) => {
  let n = castleStep(owned) >= BUILD_COUNT ? 1 : 0;
  while (n > 0 && owned.includes(kingdomId(n + 1, BUILD_COUNT))) n++;
  return n;
};
/** Numéro du château en cours de construction. */
export const activeCastle = (owned: string[]) => castlesBuilt(owned) + 1;
/** Étapes franchies du château en cours (0 = terrain nu). */
export const activeStep = (owned: string[]) => {
  const c = activeCastle(owned);
  if (c === 1) return castleStep(owned);
  let n = 0;
  for (let i = 1; i <= BUILD_COUNT; i++) if (owned.includes(kingdomId(c, i))) n = i;
  return n;
};
export const nextCastle = (owned: string[]) => {
  const c = activeCastle(owned);
  return c === 1 ? BUILD_STEPS[castleStep(owned)]?.id : kingdomId(c, activeStep(owned) + 1);
};
/** Décors du jardin : chacun s'ouvre à une étape du château (img = fichier dans static/castle). */
export interface Deco { id: string; price: number; stage: number; img: string }
export const DECOS: Deco[] = [
  { id: 'deco-flowerbed', price: 60, stage: 1, img: 'deco-flowerbed' },
  { id: 'deco-tree', price: 90, stage: 1, img: 'deco-tree' },
  { id: 'deco-bench', price: 150, stage: 2, img: 'deco-bench' },
  { id: 'deco-lantern', price: 200, stage: 2, img: 'deco-lantern' },
  { id: 'deco-pond', price: 400, stage: 3, img: 'deco-pond' },
  { id: 'deco-swing', price: 600, stage: 3, img: 'deco-swing' },
  { id: 'deco-fountain', price: 1200, stage: 4, img: 'deco-fountain' },
  { id: 'deco-statue-duck', price: 2500, stage: 5, img: 'deco-statue-duck' },
  { id: 'deco-wheelbarrow', price: 20, stage: 1, img: 'deco-wheelbarrow' },
  { id: 'deco-brick-pile', price: 30, stage: 1, img: 'deco-brick-pile' },
  { id: 'deco-flag-red', price: 120, stage: 2, img: 'deco-flag-red' },
  { id: 'deco-flag-blue', price: 120, stage: 2, img: 'deco-flag-blue' },
  { id: 'deco-banner-couyaya', price: 250, stage: 2, img: 'deco-banner-couyaya' },
  { id: 'deco-torch-pair', price: 350, stage: 3, img: 'deco-torch-pair' },
  { id: 'deco-crane', price: 800, stage: 3, img: 'deco-crane' }
];
export const decoOf = (id: string) => DECOS.find((d) => d.id === id);
/** Meubles des cinq premières salles : trois par salle, posés en calques sur la salle vide ; les trois achetés, la salle meublée apparaît. (x, y, size : position par défaut en % de la scène.) */
export const ROOM_NAMES = ['hall', 'bedroom', 'kitchen', 'library', 'throne'];
export interface Furn { id: string; room: string; n: number; price: number; img: string; x: number; y: number; size: number }
const furns = (room: string, prices: number[], spots: [number, number, number][]): Furn[] =>
  prices.map((price, i) => ({ id: `furn-${room}-${i + 1}`, room, n: i + 1, price, img: `furn-${room}-0${i + 1}`, x: spots[i][0], y: spots[i][1], size: spots[i][2] }));
export const FURNS: Furn[] = [
  ...furns('hall', [20, 30, 45], [[50, 88, 38], [28, 62, 28], [60, 32, 24]]),
  ...furns('bedroom', [30, 45, 65], [[34, 78, 38], [74, 60, 28], [66, 90, 30]]),
  ...furns('kitchen', [40, 60, 85], [[30, 66, 30], [58, 88, 30], [76, 52, 28]]),
  ...furns('library', [50, 75, 100], [[28, 72, 30], [68, 86, 28], [76, 58, 30]]),
  ...furns('throne', [70, 100, 140], [[52, 70, 26], [52, 92, 34], [84, 80, 26]])
];
export const furnOf = (id: string) => FURNS.find((f) => f.id === id);
export const roomIndexOf = (room: string) => ROOM_NAMES.indexOf(room) + 1;
/** Cadeau (une seule fois, marqueur `gift:furn1`) : qui avait déjà acheté une salle reçoit les 3 meubles des salles achetées (et du hall), à 0 ⭐. */
export const FURN_GIFT = 'gift:furn1';
export function giftFurniture(owned: string[], paid: Paid = {}): { owned: string[]; paid: Paid; gifted: number } | undefined {
  if (owned.includes(FURN_GIFT)) return undefined;
  const bought = roomsOf(owned).map((id) => ROOM_NAMES[Number(id.slice(5)) - 1]).filter(Boolean);
  const rooms = bought.length ? new Set(['hall', ...bought]) : new Set<string>();
  const add = FURNS.filter((f) => rooms.has(f.room) && !owned.includes(f.id)).map((f) => f.id);
  return { owned: [...owned, ...add, FURN_GIFT], paid: { ...paid, ...Object.fromEntries(add.map((id) => [id, 0])) }, gifted: add.length };
}
export const roomDone = (room: string, owned: string[]) => FURNS.filter((f) => f.room === room).every((f) => owned.includes(f.id));
export const decosOf = (owned: string[]) => DECOS.filter((d) => owned.includes(d.id));
/** Cadeau pour le Couyaya d'un frère ou d'une sœur. */
export const GIFT_PRICE = 100;
export const isGiftSent = (id: string) => id.startsWith('giftsent:');
export const giftsSentOf = (owned: string[]) => owned.filter(isGiftSent);
export const nextGiftSent = (owned: string[]) => `giftsent:${giftsSentOf(owned).length + 1}`;

export const accessory = (id: string): Accessory | undefined =>
  isChest(id)
    ? { id, kind: 'chest', slot: 'none', price: CHEST_PRICE, aspect: 1, emoji: gift(id) }
    : isRoom(id)
      ? { id, kind: 'room', slot: 'none', price: roomPrice(id), aspect: 1, emoji: ROOM_ICONS[(Number(id.slice(5)) - 2) % ROOM_ICONS.length] }
      : isGiftSent(id)
        ? { id, kind: 'giftsent', slot: 'none', price: GIFT_PRICE, aspect: 1, emoji: '🎁' }
        : isCastle(id)
          ? buildStep(id) && { id, kind: 'castle', slot: 'none', price: buildStep(id)!.price, aspect: 1, emoji: '🏰' }
          : decoOf(id)
            ? { id, kind: 'deco', slot: 'none', price: decoOf(id)!.price, aspect: 1, emoji: '🌳' }
            : furnOf(id)
              ? { id, kind: 'deco', slot: 'none', price: furnOf(id)!.price, aspect: 1, emoji: '🛋️' }
              : CATALOG.find((a) => a.id === id);

/** L'objet porté ou choisi d'un genre donné (musique, cadre…), s'il y en a un. */
export const chosen = (worn: string[] = [], kind: Kind): Accessory | undefined => worn.map(accessory).find((a) => a?.kind === kind);

/** `paid` : prix réellement payés (achats récents) ; sinon l'ancien tarif des six premiers objets, sinon le prix actuel. */
export type Paid = Record<string, number>;
export const price = (id: string, paid: Paid = {}) => paid[id] ?? LEGACY[id] ?? accessory(id)?.price ?? 0;
export const spent = (owned: string[], paid: Paid = {}) => owned.reduce((sum, id) => sum + price(id, paid), 0);
/** Étoiles disponibles : gagnées moins dépensées. */
export const balance = (earned: number, owned: string[], paid: Paid = {}) => Math.max(0, earned - spent(owned, paid));

/** Achats répétables : un numéro de suite à chaque fois (coffres, pièces, cadeaux). */
const repeatable = (id: string, owned: string[]) => (isChest(id) ? id === nextChest(owned) : isRoom(id) ? id === nextRoom(owned) : isGiftSent(id) ? id === nextGiftSent(owned) : isCastle(id) ? id === nextCastle(owned) : undefined);

export function canBuy(id: string, earned: number, owned: string[], paid: Paid = {}): boolean {
  const item = accessory(id);
  const again = repeatable(id, owned);
  if (!item || (again === undefined && owned.includes(id)) || again === false) return false;
  if (decoOf(id) && decoOf(id)!.stage > castleStage(owned)) return false;
  if (decoOf(id) && castleStep(owned) < CABIN_STEP) return false;
  const f = furnOf(id);
  if (f && (castleStep(owned) < CABIN_STEP || roomIndexOf(f.room) > 1 + roomsOf(owned).length)) return false;
  return balance(earned, owned, paid) >= item.price;
}

/** Achat : renvoie la nouvelle liste et les prix payés ; rien ne change si le solde ne suffit pas. */
export function buy(id: string, earned: number, owned: string[], paid: Paid = {}): { owned: string[]; paid: Paid } {
  if (!canBuy(id, earned, owned, paid)) return { owned, paid };
  return { owned: [...owned, id], paid: { ...paid, [id]: accessory(id)!.price } };
}

/** Porter ou retirer : un seul objet par emplacement (un chapeau remplace l'autre). Un objet non possédé ou non portable est ignoré. */
export function toggleWorn(id: string, owned: string[], worn: string[]): string[] {
  const item = accessory(id);
  if (!item || !owned.includes(id) || item.slot === 'none') return worn;
  if (worn.includes(id)) return worn.filter((w) => w !== id);
  return [...worn.filter((w) => accessory(w)?.slot !== item.slot), id];
}

/** Objets réellement portés (possédés, connus), pour afficher sans risque des données anciennes ou modifiées. */
export const wornNow = (owned: string[] = [], worn: string[] = []) => worn.filter((id) => owned.includes(id) && accessory(id) && accessory(id)!.slot !== 'none');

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
  if (!item || item.kind !== 'gear' || !a) return undefined;
  const at = (width: number, cx: number, cy: number, behind = false): Placement => ({
    width: width * 100,
    left: (cx - width / 2) * 100,
    top: (cy - (width * item.aspect) / 2) * 100,
    behind,
    art: item.base ?? item.id,
    filter: item.filter
  });
  switch (item.base ?? id) {
    case 'wings-gem': return at(a.hw * 2.3, a.ex, a.ey + a.hw * 0.85, true);
    case 'cape-stars': return at(a.hw * 1.9, a.ex, a.ey + a.hw * 1.2, true);
    case 'glasses-star': return at(a.sp * 2.3, a.ex, a.ey);
    case 'bowtie': return at(a.hw * 0.5, a.ex, a.ey + a.hw * 0.6);
    case 'headphones': {
      // Derrière la tête : on ne voit que l'arceau au-dessus et les coussinets de chaque côté, jamais devant le visage.
      const w = a.hw * 1.75;
      return at(w, a.ex, a.ey + w * item.aspect * 0.05, true);
    }
    case 'hat-pirate': {
      const w = a.hw * 1.12;
      return at(w, a.ex, a.ey - a.hw * 0.3 - (w * item.aspect) / 2);
    }
    case 'crown-diamond': {
      const w = a.hw * 0.85;
      return at(w, a.ex, a.ey - a.hw * 0.3 - (w * item.aspect) / 2);
    }
    case 'hat-wizard': {
      const w = a.hw * 0.95;
      return at(w, a.ex, a.ey - a.hw * 0.28 - (w * item.aspect) / 2);
    }
    case 'backpack': return at(a.hw * 0.62, a.ex + a.hw * 0.5, a.ey + a.hw * 0.9, true);
  }
}
