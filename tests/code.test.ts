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
