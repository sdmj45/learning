import { expect, it } from 'vitest';
import { journey, needed } from '../src/engine/journey';
import { attempt } from './helpers';

const stops = [
  { id: 'hard', count: 1, difficulty: 3, step: 1 },
  { id: 'easy2', count: 1, difficulty: 1, step: 2 },
  { id: 'easy1', count: 1, difficulty: 1, step: 1 }
];
const played = (...ids: string[]) => ids.map((id) => attempt({ activityId: id, instanceId: id, correct: true }));
const state = (...ids: string[]) => journey(stops, played(...ids)).levels.map((l) => `${l.activity.id}:${l.done ? 'done' : l.open ? 'open' : 'locked'}`);

it('ouvre un niveau à la fois, du plus facile au plus difficile', () => {
  expect(state()).toEqual(['easy1:open', 'easy2:locked', 'hard:locked']);
  expect(state('easy1')).toEqual(['easy1:done', 'easy2:open', 'hard:locked']);
  expect(journey(stops, played('easy1', 'easy2', 'hard')).current).toBe(3);
});

it('reste fermé après un niveau non réussi, même déjà joué', () => {
  expect(journey(stops, played('hard')).levels.map((l) => l.open)).toEqual([true, false, false]);
});

it('demande de vraies réussites', () => {
  expect([needed(5), needed(6)]).toEqual([4, 5]);
  const wrong = [attempt({ activityId: 'easy1', instanceId: 'easy1', correct: false })];
  expect(journey(stops, wrong).current).toBe(0);
});

it('niveaux facultatifs : restent ouverts mais ne bloquent pas, « Jouer » démarre plus haut', async () => {
  const { subjectJourney } = await import('../src/engine/journey');
  const list = [
    { id: 'low', subject: 'm', count: 1, difficulty: 1, step: 1, optional: true },
    { id: 'grade', subject: 'm', count: 1, difficulty: 1, step: 2, optional: false },
    { id: 'next', subject: 'm', count: 1, difficulty: 2, step: 3, optional: false }
  ];
  const j = subjectJourney(list, [], (a) => a.optional);
  expect(j.levels.map((l) => `${l.activity.id}:${l.open}`)).toEqual(['low:true', 'grade:true', 'next:false']);
  expect(j.current).toBe(1);
});
