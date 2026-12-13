import { expect, it } from 'vitest';
import { echo } from '../src/lib/speech';

it('réentend la réponse, pas la question', () => {
  expect(echo('I ___ happy.', 'am')).toBe('I am happy.');
  expect(echo('My pen is in my bag. Where is the pen?', 'in the bag')).toBe('in the bag');
  expect(echo('pear', '🍐')).toBe('pear');
  expect(echo('eight', '8')).toBe('eight');
  expect(echo(undefined, 'shoe')).toBe('shoe');
});
