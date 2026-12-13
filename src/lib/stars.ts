import { points } from '../engine/points';
import { rewards } from '../engine/rewards';
import type { Attempt } from '../engine/types';
import { exerciseKey } from '../modules';
import { pointRule, rules } from './content';

/** Étoiles, badges et score d'un enfant : seule une question différente réussie rapporte. */
const keyOf = (a: Attempt) => exerciseKey(a.exercise);
export function childRewards(attempts: Attempt[]) {
  const { total, best } = points(pointRule, attempts, keyOf);
  return { ...rewards(rules, attempts, keyOf), points: total, best };
}
