import { describe, expect, it } from 'vitest';
import { ageMode } from '../src/engine/ageMode';
import { activities, templates } from '../src/lib/content';
import { childJourney, forAge } from '../src/lib/levels';
import { generate, validate, view } from '../src/modules';

const config = (id: string) => templates.find((t) => t.id === id)!;
const make = (id: string, seed: number) => generate(config(id), 1, seed, 'test');

describe('mode selon l’âge', () => {
  it('bascule en mode tout-petits jusqu’à 6 ans', () => {
    expect([ageMode(2021, 2026), ageMode(2020, 2026), ageMode(2019, 2026), ageMode(2016, 2026)]).toEqual(['toddler', 'school', 'school', 'school']);
  });
  it('un enfant de 5 ans a les niveaux tout-petits dans son parcours, pas celui de 11 ans', () => {
    const ids = (year: number) => forAge(year).map((a) => a.id);
    expect(ids(new Date().getFullYear() - 5)).toContain('e12-toddler-associer');
    expect(ids(new Date().getFullYear() - 11)).not.toContain('e12-toddler-associer');
  });
});

describe('entrée directe des tout-petits', () => {
  it('les niveaux tout-petits ouvrent le parcours d’un enfant de 5 ans, pas celui d’un plus grand', () => {
    const year = new Date().getFullYear();
    const first = (birth: number) => childJourney(birth, []).levels.find((l) => l.open)!.activity;
    expect(first(year - 5).templates[0]).toMatch(/^toddler-/);
    expect(first(year - 8).templates[0]).not.toMatch(/^toddler-/);
  });
});

describe('modèles tout-petits', () => {
  it('compter : la bonne réponse est le nombre d’images, une seule bonne réponse', () => {
    for (let seed = 0; seed < 200; seed++) {
      const ex = make('toddler-count', seed);
      const v = view(ex);
      expect([...v.pic!]).toHaveLength(Number(ex.params.count));
      const good = v.choices!.filter((c) => validate(ex, c.id).correct);
      expect(good.map((c) => c.id)).toEqual([String(ex.params.count)]);
      expect(v.choices!.every((c) => Number(c.id) >= 1)).toBe(true);
    }
  });
  it('comparer : plus / moins, jamais d’égalité, correction cohérente', () => {
    const seen = new Set<string>();
    for (let seed = 0; seed < 300; seed++) {
      const ex = make('toddler-compare', seed);
      const { a, b, mode } = ex.params as { a: number; b: number; mode: string };
      expect(a).not.toBe(b);
      seen.add(`${mode}`);
      const expected = (a > b) === (mode === 'more') ? 'a' : 'b';
      expect(validate(ex, expected).correct).toBe(true);
      expect(validate(ex, expected === 'a' ? 'b' : 'a').correct).toBe(false);
      expect(view(ex).promptKey).toBe(`q.toddler-compare.${mode}`);
    }
    expect([...seen].sort()).toEqual(['less', 'more']);
  });
  it('associer : glisser ; la cible a la même forme que la bonne réponse, formes toutes différentes', () => {
    for (let seed = 0; seed < 200; seed++) {
      const ex = make('toddler-match', seed);
      const v = view(ex);
      expect(v.interaction).toBe('drag');
      const ids = v.choices!.map((c) => c.id);
      expect(new Set(ids).size).toBe(ids.length);
      expect(ids).toContain(v.target!.shape);
      expect(validate(ex, v.target!.shape!).correct).toBe(true);
      expect(ids.filter((i) => validate(ex, i).correct)).toHaveLength(1);
    }
  });
  it('couleurs : un seul rond de la bonne couleur, trois couleurs différentes', () => {
    for (let seed = 0; seed < 200; seed++) {
      const ex = make('toddler-color', seed);
      const v = view(ex);
      expect(v.choices).toHaveLength(3);
      expect(new Set(v.choices!.map((c) => c.color)).size).toBe(3);
      expect(v.choices!.filter((c) => validate(ex, c.id).correct).map((c) => c.id)).toEqual([String(ex.params.obj)]);
      expect(v.promptKey).toBe(`q.toddler-color.${ex.params.obj}`);
      expect(v.pic).toBeTruthy();
    }
  });
  it('les modèles classiques restent en mode toucher', () => {
    expect(view(generate(config('count'), 1, 1, 't')).interaction).toBe('tap');
  });
  it('les niveaux tout-petits existent dans le contenu', () => {
    expect(activities.filter((a) => a.id.includes('toddler')).map((a) => a.templates[0]).sort()).toEqual(['toddler-color', 'toddler-compare', 'toddler-count', 'toddler-diff', 'toddler-match', 'toddler-maze-img', 'toddler-memory', 'toddler-order', 'toddler-pattern', 'toddler-puzzle-img', 'toddler-shadow', 'toddler-size-order', 'toddler-sort-colors', 'toddler-sort-shapes']);
  });
});

it('un enfant de CP (6 ans) est en mode scolaire : pas de niveaux tout-petits, « Jouer » démarre à sa classe', () => {
  const year = new Date().getFullYear();
  const ids = forAge(year - 6, 'CP');
  expect(ids.some((a) => a.templates.some((t) => t.startsWith('toddler-')) && a.wave === 0)).toBe(false);
  const first = childJourney(year - 6, [], 'CP').levels.find((l) => l.open && !l.activity.optional)!;
  expect(first.activity.templates[0]).not.toMatch(/^toddler-/);
  const math = childJourney(year - 6, [], 'CP').levels.filter((l) => l.activity.subject === 'math');
  expect(math.find((l) => l.activity.id === 'e1-formes')?.activity.optional).toBe(true);
  expect(forAge(year - 8).some((a) => a.templates.some((t) => t.startsWith('toddler-')))).toBe(false);
});

describe('niveaux sans fin', () => {
  it('niveau par niveau, difficulté croissante plafonnée, jamais de fin', async () => {
    const { endlessActivity, endlessLevel, endlessDifficulty, MAX_DIFFICULTY } = await import('../src/lib/endless');
    const { needed } = await import('../src/engine/journey');
    expect(endlessDifficulty(1)).toBe(1);
    expect(endlessDifficulty(3)).toBe(2);
    expect(endlessDifficulty(500)).toBe(MAX_DIFFICULTY);
    const mk = (activityId: string, i: number, correct = true) => ({ id: `${activityId}${i}`, instanceId: `${activityId}-${i}`, activityId, correct }) as never;
    expect(endlessLevel([])).toBe(1);
    const passed = Array.from({ length: needed(5) }, (_, i) => mk('inf-1', i));
    expect(endlessLevel(passed)).toBe(2);
    expect(endlessLevel([...passed, mk('inf-2', 0), mk('inf-2', 1)])).toBe(2);
    const many = Array.from({ length: 40 }, (_, k) => Array.from({ length: needed(5) }, (_, i) => mk(`inf-${k + 1}`, i))).flat();
    expect(endlessLevel(many)).toBe(41);
    expect(endlessActivity(7).templates).toContain('toddler-add');
  });

  it('toddler-add : somme exacte, les nombres grandissent avec la difficulté', () => {
    const cfg = { id: 'toddler-add', conceptId: 'eveil.addition', range: [2, 4] as [number, number], grow: 1, hints: 2, version: '1' };
    let top = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const ex = generate(cfg as never, 5, seed, '1');
      const sum = Number(ex.params.a) + Number(ex.params.b);
      expect(validate(ex, String(sum)).correct).toBe(true);
      expect(Number(ex.params.a)).toBeGreaterThanOrEqual(1);
      expect(Number(ex.params.b)).toBeGreaterThanOrEqual(1);
      top = Math.max(top, sum);
    }
    expect(top).toBeGreaterThan(5);
  });
});

describe('auto-contrôle de toutes les questions générées', () => {
  it('chaque question a exactement une bonne réponse parmi des choix distincts', () => {
    for (const cfg of templates) {
      for (const level of [1, 2, 3, 4]) {
        for (let seed = 0; seed < 40; seed++) {
          const ex = generate(cfg, level, seed, 'selfcheck');
          const v = view(ex);
          const choices = v.choices;
          if (!choices || choices.length === 0) continue;
          const ids = choices.map((c) => c.id);
          const where = `${cfg.id} niveau ${level} graine ${seed}`;
          expect(new Set(ids).size, `${where}: choix en double`).toBe(ids.length);
          expect(ids.filter((i) => validate(ex, i).correct).length, `${where}: il faut exactement une bonne réponse`).toBe(1);
          const colors = cfg.id === 'toddler-color' ? choices.map((c) => c.color) : [];
          expect(new Set(colors).size, `${where}: couleurs en double`).toBe(colors.length);
        }
      }
    }
  });
});

describe('niveaux sans fin pour les écoliers', () => {
  it('un enfant de CM1 a un réservoir de modèles scolaires, valides et sans modèles tout-petits', async () => {
    const { schoolPool, endlessActivity } = await import('../src/lib/endless');
    const year = new Date().getFullYear() - 9;
    const pool = schoolPool(year, 1, 'CM1');
    expect(pool.length).toBeGreaterThan(5);
    expect(pool.some((id) => id.startsWith('toddler-'))).toBe(false);
    expect(pool.every((id) => templates.some((t) => t.id === id))).toBe(true);
    expect(schoolPool(year, 5, 'CM1').length).toBeGreaterThanOrEqual(pool.length);
    const a = endlessActivity(7, pool);
    expect(a.templates.length).toBeLessThanOrEqual(5);
    expect(a.templates.every((id) => pool.includes(id))).toBe(true);
    for (const id of pool) for (let seed = 0; seed < 5; seed++) expect(() => generate(config(id), a.difficulty, seed, 't')).not.toThrow();
  });
});

describe('séries variées', () => {
  it('diversePool : cinq modèles différents, façons de répondre variées, propres à chaque niveau', async () => {
    const { diversePool, schoolPool } = await import('../src/lib/endless');
    const { interactionOf } = await import('../src/modules');
    const pool = schoolPool(new Date().getFullYear() - 9, 1, 'CM1');
    const kinds = new Set(pool.map(interactionOf));
    for (let level = 1; level <= 30; level++) {
      const pick = diversePool(pool, level);
      expect(pick.length).toBe(Math.min(5, pool.length));
      expect(new Set(pick).size).toBe(pick.length);
      expect(new Set(pick.map(interactionOf)).size).toBeGreaterThanOrEqual(Math.min(kinds.size, 2));
    }
    expect(diversePool(pool, 1)).not.toEqual(diversePool(pool, 2));
    expect(diversePool(pool, 3)).toEqual(diversePool(pool, 3));
  });
});

describe('niveaux sans fin par île et croissance', () => {
  it('identifiants par matière, niveau propre à chaque île', async () => {
    const { endlessId, endlessLevel, endlessLevelOf, endlessSubject, isEndless, endlessProgress } = await import('../src/lib/endless');
    const { needed } = await import('../src/engine/journey');
    expect(endlessId(3)).toBe('inf-3');
    expect(endlessId(3, 'math')).toBe('inf-math-3');
    expect(isEndless('inf-math-3') && isEndless('inf-3') && !isEndless('e1-count') && !isEndless('inf-x-')).toBe(true);
    expect(endlessLevelOf('inf-french-12')).toBe(12);
    expect(endlessSubject('inf-french-12')).toBe('french');
    expect(endlessSubject('inf-12')).toBeUndefined();
    const mk = (activityId: string, i: number) => ({ activityId, instanceId: `${activityId}-${i}`, correct: true }) as never;
    const done = Array.from({ length: needed(5) }, (_, i) => mk('inf-math-1', i));
    expect(endlessLevel(done, 'math')).toBe(2);
    expect(endlessLevel(done, 'french')).toBe(1);
    expect(endlessLevel(done)).toBe(1);
    expect(endlessProgress([mk('inf-math-1', 0)], 'math')).toBeGreaterThan(0);
  });
  it('Couyaya grandit à chaque niveau sans jamais rétrécir, avec un plafond', async () => {
    const { growth, tierOf } = await import('../src/lib/fun');
    let last = 0;
    for (let l = 0; l <= 80; l++) {
      expect(growth(l)).toBeGreaterThanOrEqual(last);
      last = growth(l);
    }
    expect(growth(0)).toBeLessThan(0.75);
    expect(growth(7)).toBeGreaterThanOrEqual(1.17);
    expect(growth(500)).toBe(1.6);
    expect([tierOf(5), tierOf(10), tierOf(15), tierOf(20)]).toEqual([0, 1, 2, 3]);
  });
});
