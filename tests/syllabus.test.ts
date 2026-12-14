import { describe, expect, it } from 'vitest';
import { concepts } from '../src/lib/content';
import { cycleSubjects, syllabus } from '../src/lib/content/syllabus';
import { coverage, itemsFor, subjectsForGrade } from '../src/engine/syllabus';

describe('programme officiel', () => {
  it('chaque niveau a ses matières obligatoires', () => {
    expect(subjectsForGrade(cycleSubjects, 'CE1').map((s) => s.id)).toContain('emc');
    expect(subjectsForGrade(cycleSubjects, '5e').map((s) => s.id)).toEqual(expect.arrayContaining(['physchimie', 'svt', 'techno', 'lv2']));
  });
  it.each(syllabus)('$subject : ids uniques, sources connues, concepts existants et du bon niveau', (pack) => {
    const ids = pack.items.map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const i of pack.items) {
      expect(pack.sources[i.ref], i.id).toBeTruthy();
      if (i.concept) {
        const c = concepts.concepts.find((x) => x.id === i.concept);
        expect(c, i.concept).toBeTruthy();
        if (i.grade) expect(c!.grade, i.concept).toBe(i.grade);
      }
    }
  });
  it('chaque matière de la liste officielle qui a un fichier est reconnue', () => {
    const ids = new Set(cycleSubjects.flatMap((c) => c.subjects.map((s) => s.id)));
    for (const p of syllabus) expect(ids.has(p.subject), p.subject).toBe(true);
  });
  it('les attendus de cycle sans niveau comptent pour tout le cycle', () => {
    const sciences = syllabus.find((p) => p.subject === 'sciences')!;
    expect(itemsFor(sciences, 'CM2').length).toBeGreaterThan(0);
    expect(itemsFor(sciences, 'CE1').length).toBe(0);
  });
  it('calcule la couverture', () => {
    const math = syllabus.find((p) => p.subject === 'maths')!;
    const c = coverage(itemsFor(math, 'CM2', true));
    expect(c.covered).toBeGreaterThan(0);
    expect(c.total).toBeGreaterThan(c.covered);
  });
});
