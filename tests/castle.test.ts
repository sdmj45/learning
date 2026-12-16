import { describe, expect, it } from 'vitest';
import { CASTLE_PRICES, DECOS, buy, canBuy, castleStage, nextCastle } from '../src/engine/shop';

describe('château', () => {
  it('commence à l\'étape 1 et monte dans l\'ordre', () => {
    expect(castleStage([])).toBe(1);
    expect(canBuy('castle:3', 99999, [])).toBe(false);
    const a = buy('castle:2', 99999, []);
    expect(castleStage(a.owned)).toBe(2);
    expect(nextCastle(a.owned)).toBe('castle:3');
    expect(a.paid['castle:2']).toBe(CASTLE_PRICES[1]);
  });
  it('s\'arrête au palais et exige assez d\'étoiles', () => {
    expect(canBuy('castle:2', CASTLE_PRICES[1] - 1, [])).toBe(false);
    const all = ['castle:2', 'castle:3', 'castle:4', 'castle:5'];
    expect(nextCastle(all)).toBeUndefined();
    expect(canBuy('castle:6', 1e9, all)).toBe(false);
  });
  it('les décors s\'ouvrent avec les étapes et ne s\'achètent qu\'une fois', () => {
    const fountain = DECOS.find((d) => d.stage === 4)!;
    expect(canBuy(fountain.id, 1e9, [])).toBe(false);
    expect(canBuy(fountain.id, 1e9, ['castle:2', 'castle:3', 'castle:4'])).toBe(true);
    expect(canBuy(DECOS[0].id, 1e9, [DECOS[0].id])).toBe(false);
  });
});
