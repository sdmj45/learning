import { expect, it } from 'vitest';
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
