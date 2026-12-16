import { describe, expect, it } from 'vitest';
import { cycleOf, curriculumOrder, gradeOf, gradeRank, standardPath, GRADES } from '../src/engine/curriculum';
import { concepts } from '../src/lib/content';

const e = (from: string, to: string) => ({ from, to, type: 'prerequisite' as const });

describe('niveaux et cycles', () => {
  it('range les niveaux en cycles 1 à 4', () => {
    expect([cycleOf('GS'), cycleOf('CP'), cycleOf('CE2'), cycleOf('CM1'), cycleOf('6e'), cycleOf('5e'), cycleOf('3e')]).toEqual([1, 2, 2, 3, 3, 4, 4]);
  });
  it('déduit le niveau : saisie > champ explicite > âge', () => {
    expect(gradeOf({ birthYear: 2021, schoolLevel: '' }, 2026)).toBe('GS');
    expect(gradeOf({ birthYear: 2016, schoolLevel: 'cm2' }, 2026)).toBe('CM2');
    expect(gradeOf({ birthYear: 2016, schoolLevel: 'CM2', grade: 'CE1' }, 2026)).toBe('CE1');
    expect(gradeOf({ birthYear: 1990, schoolLevel: '' }, 2026)).toBe('3e');
  });
});

describe('ordre du programme', () => {
  const list = [
    { id: 'c', grade: 'CM1' as const },
    { id: 'a', grade: 'CE2' as const },
    { id: 'b', grade: 'CE2' as const }
  ];
  it('ordonne par niveau puis place les prérequis avant', () => {
    expect(curriculumOrder(list, [e('b', 'a')]).map((c) => c.id)).toEqual(['b', 'a', 'c']);
  });
  it('le parcours standard coupe au niveau de l’enfant', () => {
    expect(standardPath(list, [], 'CE2').map((c) => c.id)).toEqual(['a', 'b']);
  });
});

describe('contenu étiqueté', () => {
  it('chaque notion a un niveau, et un prérequis n’est jamais plus avancé que sa suite', () => {
    const grade = new Map(concepts.concepts.map((c) => [c.id, c.grade]));
    for (const c of concepts.concepts) expect(GRADES).toContain(c.grade);
    for (const edge of concepts.edges.filter((x) => x.type === 'prerequisite'))
      expect(gradeRank(grade.get(edge.from)!), `${edge.from} → ${edge.to}`).toBeLessThanOrEqual(gradeRank(grade.get(edge.to)!));
  });
});

import { gradeOf as gradeOfLevel, pickable } from '../src/engine/curriculum';
it('liste de classes : la 6e est ouverte, 5e à 3e ramenées à CM2', () => {
  expect(pickable('6e')).toBe('6e');
  expect(pickable('5e')).toBe('CM2');
  expect(pickable('ce1')).toBe('CE1');
  expect(pickable('')).toBe('');
  expect(gradeOfLevel({ birthYear: 2010, schoolLevel: '4e' })).toBe('CM2');
});
