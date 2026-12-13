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

/** Recommande (sans jamais bloquer) : révision échue, sinon prochaine notion accessible. */
export function recommend<T extends Candidate>(
  activities: T[],
  edges: Edge[],
  mastery: (conceptId: string) => Mastery,
  now: number
): { activity: T; reason: 'review' | 'next' } | null {
  const due = activities.find((a) => {
    const m = mastery(a.conceptId);
    return m.state !== 'none' && m.nextReviewAt !== null && m.nextReviewAt <= now;
  });
  if (due) return { activity: due, reason: 'review' };

  const done = (id: string) => ['mastered', 'consolidated'].includes(mastery(id).state);
  const available = new Set(activities.map((a) => a.conceptId));
  const ready = (id: string) =>
    edges
      .filter((e) => e.type === 'prerequisite' && e.to === id && available.has(e.from))
      .every((e) => !['none', 'discovering'].includes(mastery(e.from).state));
  const next = activities.find((a) => !done(a.conceptId) && ready(a.conceptId)) ?? activities.find((a) => !done(a.conceptId));
  return next ? { activity: next, reason: 'next' } : null;
}
