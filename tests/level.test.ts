import { expect, it } from 'vitest';
import { rewards } from '../src/engine/rewards';
import { rules } from '../src/lib/content';
import { level, levelPoints } from '../src/lib/fun';
import { childRewards } from '../src/lib/stars';
import { attempt } from './helpers';

const solved = (item: string, instanceId: string) =>
  attempt({ instanceId, exercise: { templateId: 'en-be', seed: 1, params: { item, order: instanceId }, contentVersion: 't' } });

it('ne donne pas de nouvelle étoile pour une question déjà réussie', () => {
  expect(childRewards([solved('i', '0'), solved('i', '1'), solved('he', '2')]).stars).toBe(2);
  expect(rewards(rules, [solved('i', '0'), solved('i', '1')]).stars).toBe(2);
});

it('monte de niveau sans limite', () => {
  expect([level(0), level(30), level(999), level(1000), level(1250)]).toEqual([0, 1, 8, 9, 10]);
  for (let n = 1; n < 40; n++) expect(levelPoints(n)).toBeGreaterThan(levelPoints(n - 1));
});
