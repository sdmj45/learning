import { describe, expect, it } from 'vitest';
import { errorPatterns } from '../src/engine/errors';
import { computeMastery } from '../src/engine/mastery';
import { nextReview } from '../src/engine/review';
import { rewards } from '../src/engine/rewards';
import { recommend } from '../src/engine/select';
import { DAY } from '../src/engine/time';
import { rules } from '../src/lib/content';
import { attempt } from './helpers';

const series = (n: number, extra = {}) =>
  Array.from({ length: n }, (_, i) => attempt({ activityId: i % 2 ? 'a' : 'b', ...extra }));

describe('maîtrise', () => {
  it('reste prudente avec peu de preuves', () => {
    expect(computeMastery('c', []).state).toBe('none');
    const m = computeMastery('c', series(2));
    expect([m.state, m.confidence]).toEqual(['discovering', 'low']);
    expect(m.dims.reasoning).toBeNull();
  });

  it('exige des contextes variés pour « maîtrisé »', () => {
    expect(computeMastery('c', series(6)).state).toBe('mastered');
    expect(computeMastery('c', series(6, { activityId: 'a' })).state).toBe('practising');
  });

  it('ne compte que le premier essai et pénalise les indices', () => {
    const wrong = attempt({ instanceId: 'x', correct: false, at: 1 });
    const retry = attempt({ instanceId: 'x', correct: true, at: 2 });
    expect(computeMastery('c', [wrong, retry]).dims.method).toBe(0);
    expect(computeMastery('c', [attempt({ hintsUsed: 2 })]).dims.method).toBe(0.5);
  });

  it('ignore la vitesse', () => {
    expect(computeMastery('c', series(6, { timeMs: 1 })).dims).toEqual(computeMastery('c', series(6, { timeMs: 1e7 })).dims);
  });

  it('consolide après une réussite espacée d’une semaine', () => {
    const later = attempt({ at: 8 * DAY });
    expect(computeMastery('c', [...series(6), later]).state).toBe('consolidated');
  });
});

describe('révision espacée', () => {
  const at = (day: number, correct = true) => attempt({ at: day * DAY + DAY / 2, correct });

  it('monte les paliers 1 jour, 1 semaine, 1 mois', () => {
    expect(nextReview([at(0)])).toBe(at(1).at);
    expect(nextReview([at(0), at(1)])).toBe(at(8).at);
    expect(nextReview([at(0), at(1), at(8)])).toBe(at(38).at);
  });

  it('n’avance pas avant l’échéance et repart après une erreur', () => {
    expect(nextReview([at(0), at(0), at(0)])).toBe(at(1).at);
    expect(nextReview([at(0), at(1), at(8, false)])).toBe(at(8).at);
  });
});

it('regroupe les erreurs', () => {
  const list = [1, 2].map(() => attempt({ correct: false, errorType: 'unit' }));
  expect(errorPatterns(list)[0]).toMatchObject({ errorType: 'unit', count: 2 });
});

it('récompense la persévérance et les étoiles', () => {
  const list = ['x', 'y', 'z'].flatMap((instanceId) => [
    attempt({ instanceId, correct: false }),
    attempt({ instanceId })
  ]);
  const r = rewards(rules, list);
  expect(r.stars).toBe(3);
  expect(r.badges.map((b) => b.id)).toContain('perseverance');
});

it('recommande la notion suivante sans bloquer', () => {
  const list = [
    { id: '1', conceptId: 'a' },
    { id: '2', conceptId: 'b' }
  ];
  const edges = [{ from: 'b', to: 'a', type: 'prerequisite' as const }];
  const none = (id: string) => computeMastery(id, []);
  expect(recommend(list, edges, none, 0)?.activity.id).toBe('2');
});

it('backfill : une notion dont le prérequis est faible renvoie d’abord au prérequis', () => {
  const list = [
    { id: '1', conceptId: 'a' },
    { id: '2', conceptId: 'b' },
    { id: '3', conceptId: 'c' }
  ];
  const edges = [
    { from: 'b', to: 'a', type: 'prerequisite' as const },
    { from: 'c', to: 'b', type: 'prerequisite' as const }
  ];
  const none = (id: string) => computeMastery(id, []);
  const r = recommend(list, edges, none, 0, ['a', 'b', 'c']);
  expect(r).toMatchObject({ reason: 'backfill', activity: { id: '3' } });
});

it('l’ordre du programme fixe la priorité quand rien n’est faible', () => {
  const list = [
    { id: '1', conceptId: 'a' },
    { id: '2', conceptId: 'b' }
  ];
  const none = (id: string) => computeMastery(id, []);
  expect(recommend(list, [], none, 0, ['b', 'a'])?.activity.id).toBe('2');
});

describe('score de maîtrise et test d’entrée', () => {
  it('score 0 sans essai, élevé quand maîtrisé', () => {
    expect(computeMastery('c', []).score).toBe(0);
    const now = 7 * 86_400_000;
    expect(computeMastery('c', series(6), now).score).toBeGreaterThan(0.6);
  });
  it('une révision en retard fait baisser le score', () => {
    const attempts = series(6);
    const fresh = computeMastery('c', attempts, 0).score;
    const late = computeMastery('c', attempts, 90 * 86_400_000).score;
    expect(late).toBeLessThan(fresh);
  });
  it('notion acquise au test d’entrée : en cours, révision le lendemain ; jamais « maîtrisée » sans essais', () => {
    const m = computeMastery('c', [], 0, { known: true, at: 1000 });
    expect(m.state).toBe('practising');
    expect(m.nextReviewAt).toBe(1000 + 86_400_000);
    expect(computeMastery('c', [], 0, { known: false, at: 1000 }).state).toBe('none');
  });
  it('les vrais essais priment sur le test d’entrée', () => {
    expect(computeMastery('c', series(1), 0, { known: true, at: 1000 }).evidenceCount).toBe(1);
  });
});
