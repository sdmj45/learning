import { reviewQueue } from './review';
import type { Mastery } from './types';

export interface Candidate {
  id: string;
  conceptId: string;
}

export interface Edge {
  from: string;
  to: string;
  type: 'prerequisite' | 'related' | 'extends';
}

export type Reason = 'review' | 'next' | 'backfill';

/**
 * Recommande (sans jamais bloquer) : révision échue, sinon prochaine notion accessible.
 * `order` (conceptId dans l'ordre du programme) fixe la priorité ; sans lui, l'ordre des activités.
 * Si la notion visée a un prérequis non acquis (aucun essai ou découverte seulement), on le recommande d'abord (« backfill »).
 */
export function recommend<T extends Candidate>(
  activities: T[],
  edges: Edge[],
  mastery: (conceptId: string) => Mastery,
  now: number,
  order?: string[]
): { activity: T; reason: Reason } | null {
  const rank = (id: string) => {
    const i = order?.indexOf(id) ?? -1;
    return i < 0 ? Number.MAX_SAFE_INTEGER : i;
  };
  const list = order ? [...activities].sort((a, b) => rank(a.conceptId) - rank(b.conceptId)) : activities;

  // Révision échue : la plus en retard d'abord.
  const queue = reviewQueue(
    [...new Set(list.map((a) => a.conceptId))].map((id) => mastery(id)),
    now,
    1
  );
  const due = list.find((a) => a.conceptId === queue[0]);
  if (due) return { activity: due, reason: 'review' };

  const done = (id: string) => ['mastered', 'consolidated'].includes(mastery(id).state);
  const weak = (id: string) => ['none', 'discovering'].includes(mastery(id).state);
  const available = new Set(list.map((a) => a.conceptId));
  const prerequisites = (id: string) => edges.filter((e) => e.type === 'prerequisite' && e.to === id && available.has(e.from)).map((e) => e.from);
  const ready = (id: string) => prerequisites(id).every((p) => !weak(p));

  const target = list.find((a) => !done(a.conceptId));
  if (!target) return null;
  if (ready(target.conceptId)) return { activity: target, reason: 'next' };

  // Remonte jusqu'au prérequis le plus profond encore faible.
  const seen = new Set<string>();
  const deepest = (id: string): string => {
    seen.add(id);
    const next = prerequisites(id).find((p) => weak(p) && !seen.has(p));
    return next ? deepest(next) : id;
  };
  const root = deepest(target.conceptId);
  const back = list.find((a) => a.conceptId === root && root !== target.conceptId);
  if (back) return { activity: back, reason: 'backfill' };
  return { activity: list.find((a) => !done(a.conceptId) && ready(a.conceptId)) ?? target, reason: 'next' };
}
