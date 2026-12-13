import { firstAttempts } from './instances';
import { nextReview } from './review';
import { DAY } from './time';
import type { Attempt, Dimension, Mastery, MasteryState, Stage } from './types';

const DIMS_BY_STAGE: Record<Stage, Dimension[]> = {
  discover: ['understanding'],
  practise: ['method', 'fluency'],
  apply: ['application'],
  reverse: ['reasoning'],
  challenge: ['reasoning', 'application']
};

const WINDOW = 8;
/** La vitesse (timeMs) n'entre volontairement pas dans le score. */
const score = (a: Attempt) => (!a.correct ? 0 : a.hintsUsed === 0 ? 1 : 0.5);
const mean = (list: Attempt[]) => list.reduce((s, a) => s + score(a), 0) / list.length;

export function computeMastery(conceptId: string, attempts: Attempt[]): Mastery {
  const firsts = firstAttempts(attempts.filter((a) => a.conceptId === conceptId));
  const n = firsts.length;
  const dims = {} as Mastery['dims'];
  for (const dim of ['understanding', 'method', 'fluency', 'application', 'reasoning'] as Dimension[]) {
    const list = firsts.filter((a) => DIMS_BY_STAGE[a.stage].includes(dim)).slice(-WINDOW);
    dims[dim] = list.length ? mean(list) : null;
  }

  // « Maîtrisé » exige des contextes variés : au moins deux activités ou modèles.
  const contexts = new Set(firsts.map((a) => `${a.activityId}/${a.exercise.templateId}`)).size;
  const days = new Set(firsts.map((a) => Math.floor(a.at / DAY))).size;

  let state: MasteryState = n === 0 ? 'none' : n < 3 ? 'discovering' : 'practising';
  if (n >= 6 && mean(firsts.slice(-WINDOW)) >= 0.75) {
    const spaced = firsts.some((a) => score(a) === 1 && a.at - firsts[0].at >= 7 * DAY);
    if (contexts >= 2 || days >= 2) state = spaced ? 'consolidated' : 'mastered';
  }

  const confidence = n >= 10 && days >= 2 ? 'high' : n >= 5 ? 'medium' : 'low';
  return { conceptId, state, dims, evidenceCount: n, confidence, nextReviewAt: nextReview(firsts) };
}
