import { computeMastery } from './mastery';
import { toggleConcept, type Plan } from './plan';
import { DAY } from './time';
import type { Attempt } from './types';

/** Un bilan toutes les 3 semaines (fourchette visée : 2 à 4 semaines). */
export const REVIEW_DAYS = 21;
const STUCK_BELOW = 0.5;
const STUCK_GAIN = 0.15;
const STUCK_MIN_ATTEMPTS = 5;

/**
 * - add : une notion suivante devient accessible (prérequis maîtrisé) ;
 * - drop : notion maîtrisée, on libère le plan ;
 * - reinforce : beaucoup d'essais sans progrès, à reprendre (conseil, ne modifie pas le plan).
 * Rien ne s'applique sans confirmation d'un parent.
 */
export type PlanSuggestion = { kind: 'add' | 'drop' | 'reinforce'; conceptId: string; from?: string };

/** Beaucoup d'essais récents, moins d'une réponse juste sur deux, et pas d'amélioration de la première à la seconde moitié. */
function stuck(recent: Attempt[]): boolean {
  if (recent.length < STUCK_MIN_ATTEMPTS) return false;
  const rate = (list: Attempt[]) => list.filter((a) => a.correct).length / list.length;
  const half = Math.floor(recent.length / 2);
  return rate(recent) < STUCK_BELOW && rate(recent.slice(half)) - rate(recent.slice(0, half)) < STUCK_GAIN;
}

const done = (state: string) => state === 'mastered' || state === 'consolidated';

export function reviewDue(plan: Plan, attempts: Attempt[], now: number, days = REVIEW_DAYS): boolean {
  if (!attempts.length) return false;
  const last = plan.reviewedAt ?? Math.min(...attempts.map((a) => a.at));
  return now - last >= days * DAY;
}

export function planReview(plan: Plan, attempts: Attempt[], edges: { from: string; to: string; type: string }[], now: number, days = REVIEW_DAYS): PlanSuggestion[] {
  const cutoff = now - days * DAY;
  const out: PlanSuggestion[] = [];
  for (const conceptId of new Set(attempts.map((a) => a.conceptId))) {
    const current = computeMastery(conceptId, attempts, now);
    const recent = attempts.filter((a) => a.conceptId === conceptId && a.at > cutoff);
    if (stuck(recent)) out.push({ kind: 'reinforce', conceptId });
    // Le plan n'est ajustable qu'en mode personnalisé : en standard, le parcours suit déjà le niveau.
    if (plan.mode !== 'custom' || !plan.concepts.includes(conceptId) || !done(current.state)) continue;
    out.push({ kind: 'drop', conceptId });
    for (const e of edges) {
      if (e.type === 'prerequisite' && e.from === conceptId && !plan.concepts.includes(e.to) && !out.some((s) => s.kind === 'add' && s.conceptId === e.to)) {
        out.push({ kind: 'add', conceptId: e.to, from: conceptId });
      }
    }
  }
  return out;
}

/** Applique une suggestion confirmée par un parent. */
export function applySuggestion(plan: Plan, s: PlanSuggestion): Plan {
  if (s.kind === 'add' && !plan.concepts.includes(s.conceptId)) return toggleConcept(plan, s.conceptId);
  if (s.kind === 'drop' && plan.concepts.includes(s.conceptId)) return toggleConcept(plan, s.conceptId);
  return plan;
}

export const markReviewed = (plan: Plan, now: number): Plan => ({ ...plan, reviewedAt: now });
