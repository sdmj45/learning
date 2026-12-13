import { rewards } from '../engine/rewards';
import type { Attempt } from '../engine/types';
import { exerciseKey } from '../modules';
import { rules } from './content';

/** Étoiles et badges d'un enfant : une étoile par question différente réussie. */
export const childRewards = (attempts: Attempt[]) => rewards(rules, attempts, (a) => exerciseKey(a.exercise));
