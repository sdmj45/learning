import { expect, it } from 'vitest';
import { ANCHORS, CATALOG, balance, buy, canBuy, placement, toggleWorn, wornNow } from '../src/engine/shop';

it('solde = étoiles gagnées − prix des objets possédés', () => {
  expect(balance(100, [])).toBe(100);
  expect(balance(100, ['glasses-star', 'bowtie'])).toBe(65);
  expect(balance(10, ['hat-wizard'])).toBe(0);
});

it('achat : seulement si le solde suffit, une seule fois', () => {
  expect(canBuy('glasses-star', 14, [])).toBe(false);
  expect(canBuy('glasses-star', 15, [])).toBe(true);
  expect(buy('glasses-star', 15, [])).toEqual(['glasses-star']);
  expect(buy('glasses-star', 99, ['glasses-star'])).toEqual(['glasses-star']);
  expect(buy('inconnu', 999, [])).toEqual([]);
  // le solde se calcule sur ce qui est déjà acheté
  expect(canBuy('hat-wizard', 70, ['hat-pirate'])).toBe(false);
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
  for (const item of CATALOG) for (let stage = 1; stage <= 7; stage++) {
    const p = placement(item.id, stage)!;
    expect(p.width).toBeGreaterThan(5);
    expect(p.left).toBeGreaterThan(-30);
    expect(p.left + p.width).toBeLessThan(130);
  }
  expect(Object.keys(ANCHORS)).toHaveLength(7);
  expect(CATALOG.filter((a) => !a.base).reduce((s, a) => s + a.price, 0)).toBe(215);
});

it('catalogue : prix croissants jusqu’à 1000, variantes de luxe valides et placées', () => {
  const prices = CATALOG.map((a) => a.price);
  expect(Math.max(...prices)).toBeGreaterThanOrEqual(1000);
  for (const a of CATALOG) {
    if (a.base) expect(CATALOG.some((b) => b.id === a.base && b.slot === a.slot)).toBe(true);
    for (const stage of Object.keys(ANCHORS)) expect(placement(a.id, Number(stage))).toBeTruthy();
  }
});
