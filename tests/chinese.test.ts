import { describe, expect, it } from 'vitest';
import { isOn } from '../src/engine/subjectPlan';
import { activities, coreConcepts, concepts, subjects, templates } from '../src/lib/content';
import { forAge } from '../src/lib/levels';
import { generate, validate, view } from '../src/modules';

const year = new Date().getFullYear();

describe('chinois (matière facultative)', () => {
  it('désactivé par défaut, activable par le parent', () => {
    expect(subjects).toContain('chinese');
    expect(isOn(undefined, 'chinese')).toBe(false);
    expect(isOn({ chinese: { on: true } }, 'chinese')).toBe(true);
    expect(isOn(undefined, 'math')).toBe(true);
  });

  it('absent du parcours tant que le parent ne l’a pas activé, présent et adapté à l’âge ensuite', () => {
    expect(forAge(year - 8, 'CE1').some((a) => a.subject === 'chinese')).toBe(false);
    const on = forAge(year - 8, 'CE1', { chinese: { on: true } }).filter((a) => a.subject === 'chinese');
    expect(on.length).toBeGreaterThan(5);
    expect(on.every((a) => 8 >= a.ageRange[0] && 8 <= a.ageRange[1])).toBe(true);
    const little = forAge(year - 4, undefined, { chinese: { on: true } }).filter((a) => a.subject === 'chinese').map((a) => a.id);
    expect(little).toContain('zh-nombres');
    expect(little).not.toContain('zh-chengyu');
    expect(forAge(year - 12, undefined, { chinese: { on: true } }).map((a) => a.id)).toContain('zh-chengyu');
  });

  it('les notions de chinois ne se mêlent pas au parcours standard', () => {
    expect(coreConcepts.some((c) => c.id.startsWith('zh.'))).toBe(false);
    expect(concepts.concepts.some((c) => c.id.startsWith('zh.'))).toBe(true);
  });

  it('chaque question a une seule bonne réponse, la première option, et des options différentes', () => {
    const zh = templates.filter((t) => t.id.startsWith('zh-') && t.items);
    expect(zh.length).toBeGreaterThan(20);
    for (const t of zh) {
      for (let seed = 1; seed <= 25; seed++) {
        const ex = generate(t, 1, seed, 'test');
        const v = view(ex);
        expect(v.choices!.length).toBeGreaterThanOrEqual(3);
        expect(new Set(v.choices!.map((c) => c.label ?? c.pic)).size).toBe(v.choices!.length);
        const right = v.choices!.find((c) => c.id === '0')!;
        expect(validate(ex, right.id).correct, `${t.id} ${seed}`).toBe(true);
        expect(validate(ex, v.choices!.find((c) => c.id !== '0')!.id).correct).toBe(false);
      }
    }
  });

  it('assez de questions par niveau pour ne pas répéter', () => {
    for (const a of activities.filter((x) => x.subject === 'chinese')) {
      const n = a.templates.reduce((sum, id) => sum + (() => { const t = templates.find((x) => x.id === id)!; return t.items?.length ?? (t.match ?? t.classify ?? t.sort ?? []).reduce((n: number, i: any) => n + (i.pairs ?? i.cards).length, 0); })(), 0);
      expect(n, a.id).toBeGreaterThanOrEqual(a.count + 3);
    }
  });
});
