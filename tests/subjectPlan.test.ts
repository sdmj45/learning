import { describe, expect, it } from 'vitest';
import { subjectJourney } from '../src/engine/journey';
import { pickMixed, weightOf, type SubjectPrefs } from '../src/engine/subjectPlan';
import { attempt } from './helpers';

const stops = [
  { id: 'm1', subject: 'math', count: 1, difficulty: 1, step: 1 },
  { id: 'm2', subject: 'math', count: 1, difficulty: 2, step: 2 },
  { id: 'f1', subject: 'french', count: 1, difficulty: 3, step: 1 },
  { id: 'f2', subject: 'french', count: 1, difficulty: 4, step: 2 }
];
const played = (...ids: string[]) => ids.map((id) => attempt({ activityId: id, instanceId: id, correct: true }));
const state = (...ids: string[]) => subjectJourney(stops, played(...ids)).levels.map((l) => `${l.activity.id}:${l.done ? 'done' : l.open ? 'open' : 'locked'}`);

describe('parcours par matière', () => {
  it('chaque matière a son premier niveau ouvert, sans attendre les autres', () => {
    expect(state()).toEqual(['m1:open', 'm2:locked', 'f1:open', 'f2:locked']);
  });
  it('un niveau réussi ouvre le suivant de sa matière seulement', () => {
    expect(state('f1')).toEqual(['m1:open', 'm2:locked', 'f1:done', 'f2:open']);
  });
  it('current : premier niveau non réussi ; fin quand tout est fait', () => {
    expect(subjectJourney(stops, played('m1')).current).toBe(1);
    expect(subjectJourney(stops, played('m1', 'm2', 'f1', 'f2')).current).toBe(4);
  });
});

describe('mélange du jour', () => {
  const level = (subject: string) => ({ activity: { id: `${subject}-x`, subject }, index: 0 });
  const next = new Map([['math', level('math')], ['french', level('french')], ['science', level('science')]]);
  const order = ['math', 'french', 'science'];
  it('ignore les matières désactivées', () => {
    const prefs: SubjectPrefs = { math: { on: false } };
    expect(pickMixed(next, [], prefs, order)?.activity.subject).toBe('french');
  });
  it('respecte les priorités sur la durée', () => {
    const prefs: SubjectPrefs = { math: { priority: 'high' }, french: { priority: 'low' }, science: { on: false } };
    const recent: string[] = [];
    for (let i = 0; i < 40; i++) recent.push(pickMixed(next, recent.slice(-30), prefs, order)!.activity.subject);
    const math = recent.filter((s) => s === 'math').length;
    expect(math).toBeGreaterThan(24);
    expect(recent.filter((s) => s === 'french').length).toBeGreaterThan(5);
    expect(recent).not.toContain('science');
  });
  it('rend rien quand tout est désactivé', () => {
    expect(pickMixed(next, [], { math: { on: false }, french: { on: false }, science: { on: false } }, order)).toBeUndefined();
    expect(weightOf({}, 'math')).toBe(2);
  });
});
