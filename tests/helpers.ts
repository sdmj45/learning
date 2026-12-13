import type { Attempt } from '../src/engine/types';

let n = 0;
export function attempt(over: Partial<Attempt> = {}): Attempt {
  n++;
  return {
    id: `a${n}`,
    childId: 'k1',
    conceptId: 'c',
    activityId: 'a',
    instanceId: `i${n}`,
    exercise: { templateId: 't', seed: n, params: {}, contentVersion: 'test' },
    mode: 'training',
    stage: 'practise',
    difficulty: 1,
    answer: '1',
    inputMethod: 'tap',
    correct: true,
    hintsUsed: 0,
    timeMs: 1000,
    errorType: null,
    explanationScore: null,
    at: n,
    ...over
  };
}
