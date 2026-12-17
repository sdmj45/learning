import { describe, expect, it } from 'vitest';
import { SOUVENIR_POOL, nextSouvenirIn, souvenir, souvenirCount } from '../src/engine/souvenirs';

describe('souvenirs de Mimi', () => {
  it('un tous les 25 étoiles, sans fin', () => {
    expect(souvenirCount(0)).toBe(0);
    expect(souvenirCount(24)).toBe(0);
    expect(souvenirCount(25)).toBe(1);
    expect(souvenirCount(100000)).toBe(4000);
    expect(nextSouvenirIn(30)).toBe(20);
  });
  it('la liste recommence en édition suivante', () => {
    expect(souvenir(1).edition).toBe(1);
    expect(souvenir(SOUVENIR_POOL.length + 1).id).toBe(SOUVENIR_POOL[0]);
    expect(souvenir(SOUVENIR_POOL.length + 1).edition).toBe(2);
    expect(souvenir(SOUVENIR_POOL.length + 1).filter).not.toBe('none');
  });
});
