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

/** Niveau de départ issu du test d'entrée : notion jugée acquise, à vérifier par une révision. */
export interface Baseline {
  known: boolean;
  at: number;
}

const STATE_FLOOR: Record<MasteryState, number> = { none: 0, discovering: 0.15, practising: 0.4, mastered: 0.8, consolidated: 0.95 };

export function computeMastery(conceptId: string, attempts: Attempt[], now = Date.now(), baseline?: Baseline): Mastery {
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
  let nextReviewAt = nextReview(firsts);

  // Sans aucun essai, le test d'entrée donne un point de départ : « en cours », avec révision le lendemain.
  if (n === 0 && baseline?.known) {
    state = 'practising';
    nextReviewAt = baseline.at + DAY;
  }

  // Score : exactitude récente (60 %), espacement (20 %), fraîcheur (20 %, chute si la révision est en retard).
  const recent = firsts.slice(-WINDOW);
  const accuracy = recent.length ? mean(recent) : 0;
  const spacing = Math.min(days, 4) / 4;
  const overdue = nextReviewAt !== null && nextReviewAt < now ? Math.min((now - nextReviewAt) / (30 * DAY), 1) : 0;
  const measured = n === 0 ? 0 : 0.6 * accuracy + 0.2 * spacing + 0.2 * (1 - overdue);
  const unified = Math.round(Math.max(measured, STATE_FLOOR[state] * (1 - overdue / 2)) * 100) / 100;
  return { conceptId, state, dims, evidenceCount: n, score: unified, confidence, nextReviewAt };
}
