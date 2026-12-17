import { describe, expect, it } from 'vitest';
import { FURN_GIFT, giftFurniture, spent, FURNS, activeCastle, activeStep, castlesBuilt, buildStep, roomDone, BUILD_COUNT, BUILD_STEPS, CABIN_STEP, DECOS, buy, canBuy, castleStage, castleStep, nextCastle, nextRoom } from '../src/engine/shop';

const price = (id: string) => BUILD_STEPS.find((s) => s.id === id)!.price;
const buildTo = (n: number) => {
  let st = { owned: [] as string[], paid: {} as Record<string, number> };
  for (let i = 0; i < n; i++) st = buy(nextCastle(st.owned)!, 1e9, st.owned, st.paid);
  return st;
};

describe('château : du terrain nu au palais', () => {
  it('commence sur un terrain vide et monte dans l\'ordre, étape par étape', () => {
    expect(castleStep([])).toBe(0);
    expect(nextCastle([])).toBe('build:1');
    expect(canBuy('build:2', 1e9, [])).toBe(false);
    expect(canBuy('castle:3', 1e9, [])).toBe(false);
    const a = buy('build:1', 100, []);
    expect(castleStep(a.owned)).toBe(1);
    expect(a.paid['build:1']).toBe(price('build:1'));
    expect(nextCastle(a.owned)).toBe('build:2');
  });
  it('les premières étapes sont très bon marché, les prix augmentent et le total est élevé', () => {
    const prices = BUILD_STEPS.map((s) => s.price);
    expect(prices.slice(0, 3).reduce((x, y) => x + y, 0)).toBeLessThanOrEqual(30);
    expect([...prices].sort((x, y) => x - y)).toEqual(prices);
    expect(BUILD_COUNT).toBe(12);
    expect(prices.reduce((x, y) => x + y, 0)).toBeGreaterThan(25000);
  });
  it('exige assez d\'étoiles et s\'arrête au palais', () => {
    expect(canBuy('build:1', price('build:1') - 1, [])).toBe(false);
    const done = buildTo(BUILD_COUNT);
    expect(castleStep(done.owned)).toBe(BUILD_COUNT);
    expect(nextCastle(done.owned)).toBe('k2:1');
    expect(canBuy('castle:6', 1e9, done.owned)).toBe(false);
  });
  it('décors et pièces ne s\'ouvrent qu\'une fois la cabane terminée, puis selon l\'étape', () => {
    const fountain = DECOS.find((d) => d.stage === 4)!;
    expect(canBuy(DECOS[0].id, 1e9, buildTo(CABIN_STEP - 1).owned)).toBe(false);
    const cabin = buildTo(CABIN_STEP);
    expect(castleStage(cabin.owned)).toBe(1);
    expect(canBuy(DECOS[0].id, 1e9, cabin.owned)).toBe(true);
    expect(canBuy(nextRoom(cabin.owned), 1e9, cabin.owned)).toBe(true);
    expect(canBuy(fountain.id, 1e9, cabin.owned)).toBe(false);
    expect(canBuy(fountain.id, 1e9, buildTo(BUILD_COUNT - 1).owned)).toBe(true);
    expect(canBuy(DECOS[0].id, 1e9, [...cabin.owned, DECOS[0].id])).toBe(false);
  });
  it('anciens achats conservés : maison de pierre = étape 7, décor ou pièce déjà achetés = au moins la cabane', () => {
    expect(castleStep(['castle:2'])).toBe(7);
    expect(castleStage(['castle:2', 'castle:3'])).toBe(3);
    expect(castleStage(['castle:2'])).toBe(2);
    expect(nextCastle(['castle:2', 'castle:3', 'castle:4'])).toBe('build:8');
    expect(castleStep([DECOS[0].id])).toBe(CABIN_STEP);
    expect(castleStep(['room:2'])).toBe(CABIN_STEP);
    expect(nextCastle([DECOS[0].id])).toBe('castle:2');
  });
  it('meubles de salle : cabane et salle nécessaires, salle terminée quand les trois sont là', () => {
    const cabin = buildTo(CABIN_STEP);
    expect(canBuy('furn-hall-1', 1e9, [])).toBe(false);
    expect(canBuy('furn-hall-1', 1e9, cabin.owned)).toBe(true);
    expect(canBuy('furn-bedroom-1', 1e9, cabin.owned)).toBe(false);
    const two = [...cabin.owned, 'room:2'];
    expect(canBuy('furn-bedroom-1', 1e9, two)).toBe(true);
    const all = [...cabin.owned, ...FURNS.filter((f) => f.room === 'hall').map((f) => f.id)];
    expect(roomDone('hall', all)).toBe(true);
    expect(roomDone('hall', cabin.owned)).toBe(false);
    expect(canBuy('furn-hall-1', 1e9, all)).toBe(false);
  });
  it('royaume sans fin : après le palais, un nouveau terrain, prix en hausse, jamais de fin', () => {
    let st = buildTo(BUILD_COUNT);
    expect(castlesBuilt(st.owned)).toBe(1);
    expect(activeCastle(st.owned)).toBe(2);
    expect(activeStep(st.owned)).toBe(0);
    expect(buildStep('k2:1')!.price).toBeGreaterThan(buildStep('build:1')!.price - 1);
    expect(buildStep('k2:12')!.price).toBeGreaterThan(buildStep('castle:5')!.price);
    expect(canBuy('k3:1', 1e9, st.owned)).toBe(false);
    for (let i = 0; i < BUILD_COUNT; i++) st = buy(nextCastle(st.owned)!, 1e9, st.owned, st.paid);
    expect(castlesBuilt(st.owned)).toBe(2);
    expect(nextCastle(st.owned)).toBe('k3:1');
    expect(activeStep(st.owned)).toBe(0);
  });
  it('cadeau meubles : salles déjà achetées meublées une seule fois, sans coût', () => {
    const base = ['build:1', 'room:2', 'room:4'];
    const g = giftFurniture(base, {})!;
    expect(roomDone('hall', g.owned) && roomDone('bedroom', g.owned) && roomDone('library', g.owned)).toBe(true);
    expect(roomDone('kitchen', g.owned)).toBe(false);
    expect(g.gifted).toBe(9);
    expect(spent(g.owned, g.paid)).toBe(spent(base, {}));
    expect(giftFurniture(g.owned, g.paid)).toBeUndefined();
    const none = giftFurniture(['build:1'], {})!;
    expect(none.gifted).toBe(0);
    expect(none.owned).toContain(FURN_GIFT);
  });
});
