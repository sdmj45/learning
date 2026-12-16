import { describe, expect, it } from 'vitest';
import { freshest } from '../src/engine/variety';

const cycle = (values: string[]) => {
  let i = 0;
  return () => values[i++ % values.length];
};

it('préfère un exercice jamais vu', () => {
  expect(freshest(cycle(['a', 'b', 'c']), (x) => x, ['a', 'b'])).toBe('c');
});

it('quand tout a été vu, reprend le plus ancien', () => {
  expect(freshest(cycle(['c', 'b', 'a']), (x) => x, ['a', 'b', 'c'])).toBe('a');
});

describe('éviter les questions déjà posées aujourd\'hui', () => {
  it('préfère une question pas faite aujourd\'hui, même si elle a été vue plus récemment avant', () => {
    expect(freshest(cycle(['a', 'b', 'c']), (x) => x, ['c', 'b'], 60, new Set(['a']))).toBe('c');
  });
  it('si tout a été fait aujourd\'hui, prend la plus ancienne', () => {
    expect(freshest(cycle(['a', 'b']), (x) => x, ['b', 'a'], 60, new Set(['a', 'b']))).toBe('b');
  });
});
