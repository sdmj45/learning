import { expect, it } from 'vitest';
import { points } from '../src/engine/points';
import { attempt } from './helpers';

const rule = { correct: 10, wrong: 5 };
const key = (a: { instanceId: string }) => a.instanceId;
const list = (...outcomes: [string, boolean][]) => outcomes.map(([instanceId, correct]) => attempt({ instanceId, correct }));

it('ajoute, retire et ne descend jamais sous zéro', () => {
  expect(points(rule, list(['a', true], ['b', false], ['b', true]), key)).toEqual({ total: 15, best: 15 });
  expect(points(rule, list(['a', false], ['b', false], ['c', true]), key)).toEqual({ total: 10, best: 10 });
  expect(points(rule, [], key)).toEqual({ total: 0, best: 0 });
  expect(points(rule, list(['a', true], ['b', false]), key)).toEqual({ total: 5, best: 10 });
});

it('ne compte pas deux fois la même question', () => {
  expect(points(rule, list(['a', true], ['a', true]), key).total).toBe(10);
});
