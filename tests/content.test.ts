import { describe, expect, it } from 'vitest';
import { activities, concepts, objectives, templates } from '../src/lib/content';
import { checkPack, findCycle } from '../src/lib/content/check';
import { locales } from '../src/lib/i18n';
import { templates as implemented } from '../src/modules/math-geometry/templates';

describe('paquet de cours', () => {
  it('est cohérent et entièrement traduit en français', () => {
    const pack = { concepts: concepts.concepts.map((c) => c.id), edges: concepts.edges, templates, objectives, activities };
    expect(checkPack(pack, locales.fr, Object.keys(implemented))).toEqual([]);
  });

  it('contient entre 15 et 25 notions et le parcours en 8 étapes', () => {
    expect(concepts.concepts.length).toBeGreaterThanOrEqual(15);
    expect(concepts.concepts.length).toBeLessThanOrEqual(25);
    expect(activities.filter((a) => a.domain === 'geometrie').map((a) => a.step)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it('détecte un cycle de prérequis', () => {
    const e = (from: string, to: string) => ({ from, to, type: 'prerequisite' });
    expect(findCycle([e('a', 'b'), e('b', 'c'), e('c', 'a')])).toEqual(['a', 'b', 'c', 'a']);
    expect(findCycle([e('a', 'b'), e('a', 'c'), e('b', 'c')])).toBeNull();
  });
});
