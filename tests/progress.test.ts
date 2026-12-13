import { expect, it } from 'vitest';
import { progress } from '../src/engine/progress';
import { attempt } from './helpers';

it('compte les exercices, pas les essais, et les tours complets', () => {
  const list = [...[1, 2, 3, 4, 5].map((i) => attempt({ instanceId: `x${i}` })), attempt({ instanceId: 'x1' })];
  expect(progress('a', 5, list)).toEqual({ seen: 5, rounds: 1, current: 0 });
  expect(progress('a', 5, list.slice(0, 3))).toEqual({ seen: 3, rounds: 0, current: 3 });
  expect(progress('autre', 5, list).seen).toBe(0);
});
