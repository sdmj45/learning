import { expect, it } from 'vitest';
import { activities } from '../src/lib/content';
import { concepts } from '../src/lib/content';
import { PICKABLE } from '../src/engine/curriculum';

it('la 6e n\'est proposée que si elle a assez d\'exercices ; 5e à 3e restent fermées', () => {
  const sixth = new Set(concepts.concepts.filter((c) => c.grade === '6e').map((c) => c.id));
  expect(activities.filter((a) => sixth.has(a.conceptId)).length).toBeGreaterThanOrEqual(15);
  expect(PICKABLE).toContain('6e');
  for (const g of ['5e', '4e', '3e']) expect(PICKABLE as readonly string[]).not.toContain(g);
});
