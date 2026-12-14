import { describe, expect, it } from 'vitest';
import { isWrongAsset } from '../src/lib/assets';

describe('fichiers mis en cache', () => {
  it('refuse une page web à la place d’un fichier', () => {
    expect(isWrongAsset('/_app/immutable/chunks/a.js', 'text/html; charset=utf-8')).toBe(true);
    expect(isWrongAsset('/fluent/2b50.png', 'text/html')).toBe(true);
  });
  it('accepte la coquille et les vrais fichiers', () => {
    expect(isWrongAsset('/', 'text/html')).toBe(false);
    expect(isWrongAsset('/_app/immutable/chunks/a.js', 'application/javascript')).toBe(false);
  });
});
