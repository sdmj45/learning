import { expect, it } from 'vitest';
import { journey } from '../src/engine/journey';
import { attempt } from './helpers';

const stops = [
  { id: 'hard', count: 1, difficulty: 3, step: 1 },
  { id: 'easy2', count: 1, difficulty: 1, step: 2 },
  { id: 'easy1', count: 1, difficulty: 1, step: 1 }
];
const played = (...ids: string[]) => ids.map((id) => attempt({ activityId: id, instanceId: id }));
const state = (...ids: string[]) => journey(stops, played(...ids)).levels.map((l) => `${l.activity.id}:${l.done ? 'done' : l.open ? 'open' : 'locked'}`);

it('ouvre un niveau à la fois, du plus facile au plus difficile', () => {
  expect(state()).toEqual(['easy1:open', 'easy2:locked', 'hard:locked']);
  expect(state('easy1')).toEqual(['easy1:done', 'easy2:open', 'hard:locked']);
  expect(journey(stops, played('easy1', 'easy2', 'hard')).current).toBe(3);
});

it('garde ouverts les niveaux déjà joués dans le désordre', () => {
  expect(state('hard')).toEqual(['easy1:open', 'easy2:locked', 'hard:done']);
});
