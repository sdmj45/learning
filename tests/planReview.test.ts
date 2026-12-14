import { expect, it } from 'vitest';
import { defaultPlan } from '../src/engine/plan';
import { applySuggestion, markReviewed, planReview, reviewDue } from '../src/engine/planReview';
import { DAY } from '../src/engine/time';
import { attempt } from './helpers';

const now = 100 * DAY;
const edges = [{ from: 'a', to: 'b', type: 'prerequisite' }];
const run = (conceptId: string, n: number, correct: boolean, at: number) =>
  Array.from({ length: n }, (_, i) => attempt({ conceptId, correct, at: at + i, activityId: `act${i % 2}`, exercise: { templateId: `t${i % 2}`, seed: i, params: {}, contentVersion: 'x' } }));
const custom = { ...defaultPlan(), mode: 'custom' as const, concepts: ['a'] };

it('bilan dû après 3 semaines depuis le dernier bilan (ou le premier essai)', () => {
  const attempts = run('a', 3, true, 70 * DAY);
  expect(reviewDue(defaultPlan(), [], now)).toBe(false);
  expect(reviewDue(defaultPlan(), attempts, now)).toBe(true);
  expect(reviewDue(markReviewed(defaultPlan(), now - 5 * DAY), attempts, now)).toBe(false);
});

it('notion maîtrisée en mode personnalisé : proposer de la retirer et d’ajouter la suivante, sans rien appliquer', () => {
  const attempts = [...run('a', 12, true, 90 * DAY)];
  const list = planReview(custom, attempts, edges, now);
  expect(list).toEqual([{ kind: 'drop', conceptId: 'a' }, { kind: 'add', conceptId: 'b', from: 'a' }]);
  expect(custom.concepts).toEqual(['a']);
  const next = list.reduce(applySuggestion, custom);
  expect(next.concepts).toEqual(['b']);
});

it('en mode standard : pas d’ajout/retrait, mais un conseil si bloqué', () => {
  const stuck = run('b', 6, false, 90 * DAY);
  expect(planReview(defaultPlan(), [...run('a', 12, true, 90 * DAY), ...stuck], edges, now)).toEqual([{ kind: 'reinforce', conceptId: 'b' }]);
});

it('un conseil de renforcement ne change pas le plan', () => {
  expect(applySuggestion(custom, { kind: 'reinforce', conceptId: 'a' })).toBe(custom);
});
