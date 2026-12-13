import { describe, expect, it } from 'vitest';
import { categoryCounts, categoryOf, mistakeBook, weakConcepts } from '../src/engine/errors';
import { setSchool, setTier, toggleSchoolConcept, defaultPlan } from '../src/engine/plan';
import { reviewQueue } from '../src/engine/review';
import { schoolOrder } from '../src/engine/school';
import { recommend } from '../src/engine/select';
import { DAY } from '../src/engine/time';
import { computeMastery } from '../src/engine/mastery';
import { attempt } from './helpers';

const e = (from: string, to: string) => ({ from, to, type: 'prerequisite' as const });
const std = ['a', 'b', 'c', 'd'];
const edges = [e('a', 'b'), e('b', 'c'), e('c', 'd')];

describe('progression de l’école', () => {
  it('sans saisie, l’ordre standard est conservé', () => {
    expect(schoolOrder(std, undefined, edges)).toEqual(std);
  });
  it('synchro : les notions de l’école d’abord', () => {
    expect(schoolOrder(std, { concepts: ['c'], tier: 'sync' }, edges)).toEqual(['c', 'a', 'b', 'd']);
  });
  it('prévoir : ce qui suit d’abord, puis les notions en cours', () => {
    expect(schoolOrder(std, { concepts: ['b'], tier: 'preview' }, edges)).toEqual(['c', 'd', 'b', 'a']);
  });
  it('revoir : les prérequis d’abord, puis les notions en cours', () => {
    expect(schoolOrder(std, { concepts: ['c'], tier: 'review' }, edges)).toEqual(['a', 'b', 'c', 'd']);
  });
  it('cocher / décocher et changer de niveau', () => {
    let p = toggleSchoolConcept(defaultPlan(), 'x');
    expect(p.school).toEqual({ concepts: ['x'], tier: 'sync' });
    p = setTier(p, 'preview');
    expect(p.school?.tier).toBe('preview');
    expect(toggleSchoolConcept(p, 'x').school).toBeUndefined();
    expect(setSchool(p, undefined).school).toBeUndefined();
  });
  it('le parcours recommandé suit l’ordre de l’école', () => {
    const acts = std.map((c) => ({ id: c, conceptId: c }));
    const none = (id: string) => computeMastery(id, []);
    // c est en cours à l’école mais ses prérequis sont faibles : remontée au prérequis (backfill)
    expect(recommend(acts, edges, none, 0, schoolOrder(std, { concepts: ['c'], tier: 'sync' }, edges))?.reason).toBe('backfill');
  });
});

describe('révision espacée', () => {
  const item = (conceptId: string, nextReviewAt: number | null, score = 0.5, state = 'practising') => ({ conceptId, nextReviewAt, score, state });
  it('la plus en retard d’abord, plafonnée', () => {
    expect(reviewQueue([item('x', 50), item('y', 10), item('z', 30), item('w', 20)], 100, 3)).toEqual(['y', 'w', 'z']);
  });
  it('ignore les notions non commencées et non échues', () => {
    expect(reviewQueue([item('n', 1, 0, 'none'), item('f', 500), item('ok', 5)], 100)).toEqual(['ok']);
  });
  it('à échéance égale, la moins maîtrisée d’abord', () => {
    expect(reviewQueue([item('hi', 10, 0.9), item('lo', 10, 0.2)], 100)).toEqual(['lo', 'hi']);
  });
  it('recommande la révision la plus en retard', () => {
    const acts = [{ id: '1', conceptId: 'p' }, { id: '2', conceptId: 'q' }];
    const m = (id: string) => ({ ...computeMastery(id, []), state: 'practising' as const, nextReviewAt: id === 'q' ? 5 : 9 });
    expect(recommend(acts, [], m, 10)).toMatchObject({ reason: 'review', activity: { id: '2' } });
    expect(DAY).toBeGreaterThan(0);
  });
});

describe('cahier d’erreurs', () => {
  const wrong = (over = {}) => attempt({ correct: false, errorType: 'calculation', ...over });
  it('classe les causes', () => {
    expect([categoryOf('confusion'), categoryOf('calculation'), categoryOf('unit'), categoryOf('reading'), categoryOf('other')]).toEqual(['concept', 'careless', 'careless', 'reading', 'concept']);
  });
  it('une erreur est résolue quand la même question est réussie ensuite', () => {
    const a = wrong({ instanceId: 'i1', at: 1 });
    const b = attempt({ instanceId: 'i1', at: 2, correct: true });
    const c = wrong({ instanceId: 'i2', at: 3, errorType: 'confusion' });
    const book = mistakeBook([a, b, c]);
    expect(book.map((m) => [m.instanceId, m.resolved, m.category])).toEqual([['i2', false, 'concept'], ['i1', true, 'careless']]);
  });
  it('ignore les questions réussies du premier coup', () => {
    expect(mistakeBook([attempt({ instanceId: 'ok', correct: true })])).toEqual([]);
  });
  it('compte les causes non résolues et classe les notions faibles', () => {
    const book = mistakeBook([
      wrong({ instanceId: '1', conceptId: 'k', errorType: 'confusion', at: 1 }),
      wrong({ instanceId: '2', conceptId: 'k', errorType: 'incomplete', at: 2 }),
      wrong({ instanceId: '3', conceptId: 'm', errorType: 'confusion', at: 3 }),
      wrong({ instanceId: '4', conceptId: 'm', errorType: 'reading', at: 4 })
    ]);
    expect(categoryCounts(book)).toEqual({ concept: 3, careless: 0, reading: 1 });
    expect(categoryCounts(book, 'k')).toEqual({ concept: 2, careless: 0, reading: 0 });
    expect(weakConcepts(book)).toEqual(['k', 'm']);
  });
});
