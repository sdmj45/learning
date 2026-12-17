import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import yaml from 'yaml';
import { emptyProgress, isCorrect, pickExam, practiceOrder, record, shuffle, themeStats, type CodePack } from '../src/lib/code/engine';
import { STR } from '../src/lib/code/strings';

const pack = yaml.parse(readFileSync('content/code/questions.yaml', 'utf8')) as CodePack;
const LANGS = ['fr', 'en', 'zh'] as const;

describe('questions du code de la route', () => {
  it('dix thèmes ETG, aucune question orpheline, ids uniques', () => {
    expect(pack.themes).toHaveLength(10);
    const ids = pack.questions.map((q) => q.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const q of pack.questions) expect(pack.themes.some((t) => t.id === q.theme), q.id).toBe(true);
  });
  it('chaque question est complète en fr/en/zh, avec 2 à 4 options, des bonnes réponses valides et une explication', () => {
    for (const q of pack.questions) {
      for (const l of LANGS) {
        expect(q.q[l]?.trim(), `${q.id} q ${l}`).toBeTruthy();
        expect(q.explain[l]?.trim(), `${q.id} explain ${l}`).toBeTruthy();
        for (const c of q.choices) expect(c[l]?.trim(), `${q.id} choix ${l}`).toBeTruthy();
      }
      expect(q.choices.length).toBeGreaterThanOrEqual(2);
      expect(q.choices.length).toBeLessThanOrEqual(4);
      expect(q.answers.length).toBeGreaterThanOrEqual(1);
      for (const a of q.answers) expect(a).toBeLessThan(q.choices.length);
      expect(new Set(q.answers).size).toBe(q.answers.length);
    }
  });
  it('les textes de l\'interface existent dans les trois langues', () => {
    for (const [k, v] of Object.entries(STR)) for (const l of LANGS) expect(v[l]?.trim(), `${k} ${l}`).toBeTruthy();
  });
});

describe('moteur', () => {
  const q = pack.questions.find((x) => x.answers.length === 2)!;
  it('juste = exactement les bonnes réponses', () => {
    expect(isCorrect(q, q.answers)).toBe(true);
    expect(isCorrect(q, [...q.answers].reverse())).toBe(true);
    expect(isCorrect(q, [q.answers[0]])).toBe(false);
    expect(isCorrect(q, [...q.answers, 3 - q.answers[0] === q.answers[1] ? 9 : 9])).toBe(false);
  });
  it('mélange déterministe et examen proportionnel (35/40)', () => {
    expect(shuffle([1, 2, 3, 4, 5], 7)).toEqual(shuffle([1, 2, 3, 4, 5], 7));
    const e = pickExam(pack.questions, 3, pack.exam);
    expect(e.questions.length).toBe(Math.min(40, pack.questions.length));
    expect(e.pass).toBe(Math.ceil((e.questions.length * 35) / 40));
    const big = pickExam(Array.from({ length: 100 }, (_, i) => ({ ...pack.questions[0], id: `x${i}` })), 1, pack.exam);
    expect(big.questions).toHaveLength(40);
    expect(big.pass).toBe(35);
  });
  it('les erreurs reviennent d\'abord en série', () => {
    const first = pack.questions[0].id;
    let p = record(emptyProgress(), first, false);
    p = record(p, pack.questions[1].id, true);
    expect(practiceOrder(pack.questions, p, 'circulation', 5)[0].id).toBe(first);
    expect(themeStats(p, pack.questions, 'circulation')).toMatchObject({ done: 2, right: 1 });
  });
});

import { dailyBest, examThemes, mergeProgress, migrateProgress, mistakeBook, readiness, recordExam, weakestTheme } from '../src/lib/code/engine';

describe('examen blanc, carnet d\'erreurs et tableau de bord', () => {
  const live = pack.questions.filter((q) => q.review !== 'pending');
  it('tire 40 questions uniques couvrant tous les thèmes', () => {
    const e = pickExam(live, 7, pack.exam);
    expect(e.questions).toHaveLength(40);
    expect(new Set(e.questions.map((q) => q.id)).size).toBe(40);
    expect(e.pass).toBe(35);
    expect(new Set(e.questions.map((q) => q.theme)).size).toBe(pack.themes.length);
    expect(pickExam(live, 8, pack.exam).questions.map((q) => q.id)).not.toEqual(e.questions.map((q) => q.id));
  });
  it("une erreur entre au carnet, 3 bonnes réponses d'affilée l'en sortent", () => {
    const q = live[0];
    let p = record(emptyProgress(), q.id, false, 1000);
    expect(mistakeBook(live, p, 1000).map((b) => b.q.id)).toEqual([q.id]);
    p = record(p, q.id, true, 2000);
    p = record(p, q.id, true, 3000);
    expect(mistakeBook(live, p, 4000)).toHaveLength(1);
    p = record(p, q.id, true, 4000);
    expect(mistakeBook(live, p, 5000)).toHaveLength(0);
    p = record(p, q.id, false, 6000);
    expect(mistakeBook(live, p, 6000)).toHaveLength(1);
  });
  it('prêt seulement après 5 examens complets réussis de suite', () => {
    let p = emptyProgress();
    for (let i = 0; i < 5; i++) p = recordExam(p, { at: i + 1, score: 36, total: 40, pass: 35 });
    expect(readiness(p).ready).toBe(true);
    p = recordExam(p, { at: 9, score: 30, total: 40, pass: 35 });
    expect(readiness(p).ready).toBe(false);
    expect(readiness(recordExam(emptyProgress(), { at: 1, score: 10, total: 10, pass: 9 })).have).toBe(0);
  });
  it('meilleur score du jour, thème faible, résultat par thème', () => {
    const p = recordExam(recordExam(emptyProgress(), { at: Date.now(), score: 30, total: 40, pass: 35 }), { at: Date.now() + 1000, score: 33, total: 40, pass: 35 });
    expect(dailyBest(p).map((d) => d.score)).toEqual([33]);
    const a = live.find((q) => q.theme === 'route')!;
    const b = live.find((q) => q.theme === 'usagers')!;
    expect(examThemes([{ q: a, ok: true }, { q: a, ok: false }, { q: b, ok: true }])).toEqual({ route: [1, 2], usagers: [1, 1] });
    const w = weakestTheme(record(emptyProgress(), a.id, true), live, pack.themes);
    expect(w?.id).not.toBe('route');
  });
  it('fusion entre appareils : le plus récent gagne, examens réunis, anciennes données migrées', () => {
    const q = live[0].id;
    const x = record(emptyProgress(), q, false, 1000);
    const y = recordExam(record(emptyProgress(), q, true, 2000), { at: 5, score: 1, total: 1, pass: 1 });
    const m = mergeProgress(x, y);
    expect(m.stats[q].at).toBe(2000);
    expect(m.seen[q]).toBe(true);
    expect(m.exams).toHaveLength(1);
    expect(mergeProgress(y, x).stats[q].at).toBe(2000);
    expect(migrateProgress({ seen: { [q]: false } }).stats[q].w).toBe(1);
  });
});

import { dailyPlan, dailyQuestions, dailyStreak, daysUntil } from '../src/lib/code/engine';
describe('compte à rebours et série quotidienne', () => {
  const live = pack.questions.filter((q) => q.review !== 'pending');
  const noon = (d: string) => new Date(`${d}T12:00:00`).getTime();
  it("jours restants et plan réparti jusqu'à l'examen", () => {
    expect(daysUntil('2026-12-20', noon('2026-12-17'))).toBe(3);
    expect(daysUntil('2026-12-17', noon('2026-12-17'))).toBe(0);
    expect(daysUntil('2026-12-10', noon('2026-12-17'))).toBeUndefined();
    expect(daysUntil(undefined)).toBeUndefined();
    const p = dailyPlan(live, emptyProgress(), '2026-12-20', noon('2026-12-17'));
    expect(p.perDay).toBe(Math.ceil(live.length / 3));
    expect(dailyPlan(live, emptyProgress(), undefined).perDay).toBe(10);
  });
  it('série : 10 réponses par jour, jours consécutifs', () => {
    let p = emptyProgress();
    for (const d of ['2026-12-15', '2026-12-16', '2026-12-17']) for (let i = 0; i < 10; i++) p = record(p, live[i].id, true, noon(d));
    expect(dailyStreak(p, noon('2026-12-17')).streak).toBe(3);
    expect(dailyStreak(p, noon('2026-12-18'))).toMatchObject({ streak: 3, doneToday: false });
    expect(dailyStreak(p, noon('2026-12-19')).streak).toBe(0);
  });
  it('série du jour : erreurs dues d\'abord, sans doublon', () => {
    const p = record(emptyProgress(), live[5].id, false, 1000);
    const qs = dailyQuestions(live, p, pack.themes, 10, 3, 2000);
    expect(qs).toHaveLength(10);
    expect(qs[0].id).toBe(live[5].id);
    expect(new Set(qs.map((q) => q.id)).size).toBe(10);
  });
  it('fusion : date d\'examen la plus récente, jours max', () => {
    const m = mergeProgress({ examDate: '2026-12-20', examDateAt: 1, daily: { a: 3 } }, { examDate: '2027-01-05', examDateAt: 2, daily: { a: 5 } });
    expect(m.examDate).toBe('2027-01-05');
    expect(m.daily?.a).toBe(5);
  });
});
