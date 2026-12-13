import { dayKey } from './time';
import type { Attempt } from './types';

export interface RewardRule {
  id: string;
  trigger: 'attemptsInDay' | 'correctAfterError' | 'hardAttempts' | 'correctWithoutHint' | 'activeDays' | 'solvedInstance';
  threshold: number;
  reward: 'star' | 'badge';
  recognizes: string;
}

type KeyOf = (a: Attempt) => string;

function measure(trigger: RewardRule['trigger'], attempts: Attempt[], keyOf: KeyOf): number {
  const solved = new Set(attempts.filter((a) => a.correct).map((a) => a.instanceId));
  switch (trigger) {
    case 'attemptsInDay': {
      const perDay = new Map<string, number>();
      for (const a of attempts) perDay.set(dayKey(a.at), (perDay.get(dayKey(a.at)) ?? 0) + 1);
      return Math.max(0, ...perDay.values());
    }
    case 'correctAfterError': {
      const failed = new Set(attempts.filter((a) => !a.correct).map((a) => a.instanceId));
      return [...failed].filter((id) => solved.has(id)).length;
    }
    case 'hardAttempts':
      return attempts.filter((a) => a.difficulty >= 4).length;
    case 'correctWithoutHint':
      return attempts.filter((a) => a.correct && a.hintsUsed === 0).length;
    case 'activeDays':
      return new Set(attempts.map((a) => dayKey(a.at))).size;
    case 'solvedInstance':
      // Des questions différentes : refaire une question déjà réussie ne rapporte rien.
      return new Set(attempts.filter((a) => a.correct).map(keyOf)).size;
  }
}

/** Vue dérivée : étoiles et badges se recalculent entièrement à partir des essais. */
export function rewards(rules: RewardRule[], attempts: Attempt[], keyOf: KeyOf = (a) => a.instanceId) {
  let stars = 0;
  const badges: RewardRule[] = [];
  for (const rule of rules) {
    const times = Math.floor(measure(rule.trigger, attempts, keyOf) / rule.threshold);
    if (rule.reward === 'star') stars += times;
    else if (times > 0) badges.push(rule);
  }
  return { stars, badges };
}
