import { expect, it } from 'vitest';
import { ANCHORS, nextGiftSent, nextRoom, roomPrice, CATALOG, CHEST_PRICE, SETS, applyOutfit, available, collectionCount, seasonOf, titlesOf, tryOn, balance, buy, canBuy, chestsOf, gift, nextChest, placement, rarity, spent, toggleWorn, wornNow } from '../src/engine/shop';

it('solde = étoiles gagnées − prix payés ; les anciens achats gardent leur ancien prix', () => {
  expect(balance(100, [])).toBe(100);
  expect(balance(100, ['glasses-star', 'bowtie'])).toBe(65); // payés 15 + 20 avant la hausse
  expect(balance(10, ['hat-wizard'])).toBe(0);
  expect(balance(500, ['glasses-star'], { 'glasses-star': 60 })).toBe(440); // achat récent au nouveau prix
});

it('achat : seulement si le solde suffit, une seule fois', () => {
  const price = CATALOG.find((a) => a.id === 'glasses-star')!.price;
  expect(canBuy('glasses-star', price - 1, [])).toBe(false);
  expect(canBuy('glasses-star', price, [])).toBe(true);
  expect(buy('glasses-star', price, []).owned).toEqual(['glasses-star']);
  expect(buy('glasses-star', price, []).paid).toEqual({ 'glasses-star': price });
  expect(buy('glasses-star', 9999, ['glasses-star']).owned).toEqual(['glasses-star']);
  expect(buy('inconnu', 9999, []).owned).toEqual([]);
});

it('coffres surprise : achetables sans fin, chacun au numéro suivant', () => {
  let owned: string[] = [];
  let paid = {};
  for (let i = 1; i <= 5; i++) {
    expect(canBuy(`chest:${i + 1}`, 99999, owned, paid)).toBe(false);
    expect(canBuy(nextChest(owned), 99999, owned, paid)).toBe(true);
    ({ owned, paid } = buy(nextChest(owned), 99999, owned, paid));
  }
  expect(chestsOf(owned)).toHaveLength(5);
  expect(spent(owned, paid)).toBe(5 * CHEST_PRICE);
  expect(owned.every((id) => gift(id).length > 0)).toBe(true);
});

it('un seul objet par emplacement ; objet non possédé ignoré', () => {
  const owned = ['hat-pirate', 'hat-wizard', 'bowtie'];
  let worn = toggleWorn('hat-pirate', owned, []);
  worn = toggleWorn('bowtie', owned, worn);
  worn = toggleWorn('hat-wizard', owned, worn);
  expect(worn.sort()).toEqual(['bowtie', 'hat-wizard']);
  expect(toggleWorn('hat-wizard', owned, worn)).toEqual(['bowtie']);
  expect(toggleWorn('backpack', owned, worn)).toEqual(worn);
});

it('affichage : ignore les objets non possédés ou inconnus', () => {
  expect(wornNow(['bowtie'], ['bowtie', 'backpack', 'xxx'])).toEqual(['bowtie']);
  expect(wornNow(undefined, undefined)).toEqual([]);
});

it('catalogue cohérent : chaque objet est placé sur chacun des 7 stades', () => {
  for (const item of CATALOG.filter((i) => i.kind === 'gear')) for (let stage = 1; stage <= 7; stage++) {
    const p = placement(item.id, stage)!;
    expect(p.width).toBeGreaterThan(5);
    expect(p.left).toBeGreaterThan(-30);
    expect(p.left + p.width).toBeLessThan(130);
  }
  expect(Object.keys(ANCHORS)).toHaveLength(7);
});

it('catalogue : de nombreuses catégories, prix jusqu’à 10 000, identifiants uniques', () => {
  const ids = CATALOG.map((a) => a.id);
  expect(new Set(ids).size).toBe(ids.length);
  expect(Math.max(...CATALOG.map((a) => a.price))).toBeGreaterThanOrEqual(10000);
  expect(Math.min(...CATALOG.map((a) => a.price))).toBeGreaterThanOrEqual(60);
  for (const kind of ['gear', 'aura', 'scene', 'collect']) expect(CATALOG.filter((a) => a.kind === kind).length).toBeGreaterThanOrEqual(6);
  expect(rarity(60)).toBe('common');
  expect(rarity(10000)).toBe('legendary');
  for (const a of CATALOG) {
    if (a.base) expect(CATALOG.some((b) => b.id === a.base && b.slot === a.slot)).toBe(true);
    if (a.kind === 'gear') for (const stage of Object.keys(ANCHORS)) expect(placement(a.id, Number(stage))).toBeTruthy();
    else expect(placement(a.id, 1)).toBeUndefined();
  }
});

it('auras et décors : un seul de chaque, les trésors ne se portent pas', () => {
  const owned = ['aura-sun', 'aura-ice', 'scene-meadow', 'toy-bear'];
  let worn = toggleWorn('aura-sun', owned, []);
  worn = toggleWorn('scene-meadow', owned, worn);
  worn = toggleWorn('aura-ice', owned, worn);
  expect(worn.sort()).toEqual(['aura-ice', 'scene-meadow']);
  expect(toggleWorn('toy-bear', owned, worn)).toEqual(worn);
});

it('essayer : remplace l’objet du même emplacement sans rien acheter', () => {
  expect(tryOn('hat-wizard', ['hat-pirate', 'bowtie']).sort()).toEqual(['bowtie', 'hat-wizard']);
  expect(tryOn('toy-bear', ['bowtie'])).toEqual(['bowtie']);
});

it('saisons : un objet de saison n’est proposé qu’à sa saison, sauf s’il est possédé', () => {
  const snow = CATALOG.find((a) => a.id === 'scene-snow')!;
  expect(seasonOf(new Date(2026, 11, 20))).toBe('winter');
  expect(available(snow, [], new Date(2026, 11, 20))).toBe(true);
  expect(available(snow, [], new Date(2026, 6, 20))).toBe(false);
  expect(available(snow, ['scene-snow'], new Date(2026, 6, 20))).toBe(true);
  for (const season of ['winter', 'spring', 'summer', 'autumn']) expect(CATALOG.some((a) => a.season === season)).toBe(true);
});

it('collections : titres quand un ensemble est complet ; ensembles faits d’objets existants', () => {
  for (const set of SETS) for (const id of set.items) expect(CATALOG.some((a) => a.id === id)).toBe(true);
  const explorer = SETS.find((s) => s.id === 'explorer')!;
  expect(titlesOf(explorer.items.slice(1))).not.toContain('explorer');
  expect(titlesOf(explorer.items)).toContain('explorer');
  expect(collectionCount(['bowtie', 'inconnu'])).toBe(1);
});

it('tenues : seuls les objets encore possédés sont portés, un par emplacement', () => {
  expect(applyOutfit(['hat-pirate', 'bowtie', 'hat-wizard'], ['hat-pirate', 'bowtie']).sort()).toEqual(['bowtie', 'hat-pirate']);
});

it('boutique étendue : ids uniques, musiques connues, pièces et cadeaux répétables', async () => {
  const ids = CATALOG.map((a) => a.id);
  expect(new Set(ids).size).toBe(ids.length);
  const { SHOP_TRACKS } = await import('../src/lib/music');
  for (const a of CATALOG.filter((i) => i.kind === 'music')) expect(SHOP_TRACKS[a.id]).toBeDefined();
  for (const k of ['music', 'sfx', 'fx', 'theme', 'move', 'frame', 'home']) expect(CATALOG.some((a) => a.kind === k)).toBe(true);
  expect(canBuy('room:2', 99999, [], {})).toBe(true);
  expect(canBuy('room:2', 99999, ['room:2'], {})).toBe(false);
  expect(canBuy('giftsent:1', 99999, ['giftsent:1'], {})).toBe(false);
  expect(canBuy(nextGiftSent(['giftsent:1']), 99999, ['giftsent:1'], {})).toBe(true);
  expect(roomPrice(nextRoom(['room:2']))).toBeGreaterThan(roomPrice('room:2'));
});

it('images 3D : chaque image déclarée existe dans static/clay', async () => {
  const { existsSync } = await import('node:fs');
  for (const a of CATALOG) {
    for (const f of [a.img, a.kind === 'pet' ? a.emoji : undefined, a.kind === 'home' ? a.id : undefined]) if (f) expect(existsSync(`static/clay/${f}.webp`), f).toBe(true);
  }
});
