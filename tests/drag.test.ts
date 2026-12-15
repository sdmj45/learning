import { describe, expect, it } from 'vitest';
import { templates } from '../src/lib/content';
import { generate, validate, view } from '../src/modules';
import { mazeMoves } from '../src/modules/drag';

const DRAG = templates.filter((t) => ['toddler-order', 'toddler-size-order', 'toddler-sort-shapes', 'toddler-sort-colors', 'toddler-shadow', 'toddler-who-eats', 'sc-habitat', 'sc-repas', 'sc-croissance', 'en-match-animals', 'en-match-fruits', 'en-order-numbers'].includes(t.id));

/** La bonne réponse telle que le tableau la produirait : ordre des cases, ou carte:panier. */
const correct = (id: string, seed: number) => {
  const ex = generate(templates.find((t) => t.id === id)!, 1, seed, 't');
  return { ex, v: view(ex) };
};

describe('questions à glisser-déposer', () => {
  it('toutes les questions sont déclarées et ont des cartes', () => {
    expect(DRAG).toHaveLength(12);
    for (const t of DRAG) for (let s = 1; s <= 25; s++) expect(correct(t.id, s).v.cards!.length).toBeGreaterThanOrEqual(2);
  });

  it('remettre dans l’ordre : jamais déjà résolu, une seule bonne réponse', () => {
    for (const id of ['toddler-order', 'toddler-size-order', 'sc-croissance', 'en-order-numbers']) {
      for (let s = 1; s <= 25; s++) {
        const { ex, v } = correct(id, s);
        const shown = v.cards!.map((c) => c.id);
        expect(validate(ex, shown.join(',')).correct).toBe(false);
        if (id.includes('order') && id.startsWith('toddler')) expect(validate(ex, [...shown].reverse().join(',')).correct).toBe(false);
        const right = [...shown].sort((a, b) => Number(a) - Number(b));
        const asc = validate(ex, right.join(',')).correct;
        const desc = validate(ex, [...right].reverse().join(',')).correct;
        expect(asc || desc).toBe(true);
        expect(asc && desc).toBe(false);
      }
    }
  });

  it('ranger : chaque panier reçoit au moins une carte et seul le bon rangement est accepté', () => {
    for (const id of ['toddler-sort-shapes', 'toddler-sort-colors', 'sc-habitat']) {
      for (let s = 1; s <= 25; s++) {
        const { ex, v } = correct(id, s);
        const bins = v.bins!.map((b) => b.id);
        expect(new Set(bins).size).toBe(2);
        let ok = 0;
        for (let mask = 0; mask < 1 << v.cards!.length; mask++) {
          const answer = v.cards!.map((c, i) => `${c.id}:${bins[(mask >> i) & 1]}`).join(',');
          if (validate(ex, answer).correct) ok++;
        }
        expect(ok).toBe(1);
      }
    }
  });

  it('associer : une seule bonne association, et les paniers sont dans le désordre sans doublon', () => {
    for (const id of ['toddler-shadow', 'toddler-who-eats', 'sc-repas', 'en-match-animals', 'en-match-fruits']) {
      for (let s = 1; s <= 25; s++) {
        const { ex, v } = correct(id, s);
        expect(v.bins!.length).toBe(v.cards!.length);
        expect(new Set(v.bins!.map((b) => b.id)).size).toBe(v.bins!.length);
        const answer = v.cards!.map((c) => `${c.id}:${c.id}`).join(',');
        expect(validate(ex, answer).correct).toBe(true);
        const swapped = v.cards!.map((c, i) => `${c.id}:${v.cards![(i + 1) % v.cards!.length].id}`).join(',');
        expect(validate(ex, swapped).correct).toBe(false);
      }
    }
  });
});

describe('labyrinthe et puzzle', () => {
  const make = (id: string, difficulty: number, seed: number) => generate(templates.find((t) => t.id === id)!, difficulty, seed, 't');

  it.each(['toddler-maze', 'sc-maze', 'en-maze', 'logic-maze', 'sc-maze-cm', 'en-maze-cm'])('%s est parfait : toutes les cases sont reliées, un seul chemin, et seul ce chemin est accepté', (id) => {
    for (let d = 1; d <= 3; d++)
      for (let s = 1; s <= 30; s++) {
        const ex = make(id, d, s);
        const m = view(ex).maze!;
        const n = m.cols * m.rows;
        // Arbre couvrant : n - 1 passages et tout est atteignable.
        expect(m.open.reduce((sum, o) => sum + (o & 1 ? 1 : 0) + (o & 2 ? 1 : 0), 0)).toBe(n - 1);
        const seen = new Set([0]);
        const todo = [0];
        while (todo.length) for (const c of mazeMoves(m, todo.pop()!)) if (!seen.has(c)) (seen.add(c), todo.push(c));
        expect(seen.size).toBe(n);
        // Chemin juste, puis chemin tronqué ou qui traverse un mur : refusés.
        const path: number[] = [0];
        while (path[path.length - 1] !== n - 1) path.push(mazeMoves(m, path[path.length - 1]).find((c) => !path.includes(c) && (c === n - 1 || reaches(m, c, n - 1, path)))!);
        expect(validate(ex, path.join(',')).correct).toBe(true);
        expect(validate(ex, path.slice(0, -1).join(',')).correct).toBe(false);
        expect(validate(ex, `0,${n - 1}`).correct).toBe(false);
      }
  });

  it.each(['toddler-puzzle', 'sc-puzzle', 'en-puzzle'])('%s : 4 morceaux (6 au niveau 2), jamais déjà remis en place, une seule bonne association', (id) => {
    for (const [d, pieces] of [[1, 4], [2, 6]] as const)
      for (let s = 1; s <= 30; s++) {
        const ex = make(id, d, s);
        const v = view(ex);
        expect(v.cards).toHaveLength(pieces);
        expect(v.bins).toHaveLength(pieces);
        expect(v.cards!.every((c, i) => c.id === String(i))).toBe(false);
        expect(validate(ex, v.cards!.map((c) => `${c.id}:${c.id}`).join(',')).correct).toBe(true);
        expect(validate(ex, v.cards!.map((c, i) => `${c.id}:${v.cards![(i + 1) % pieces].id}`).join(',')).correct).toBe(false);
      }
  });
});

/** Y a-t-il un chemin de `from` à `to` sans repasser par `used` ? (aide du test pour suivre la bonne branche) */
function reaches(m: { cols: number; rows: number; open: number[] }, from: number, to: number, used: number[]): boolean {
  const seen = new Set([...used, from]);
  const todo = [from];
  while (todo.length) {
    const at = todo.pop()!;
    if (at === to) return true;
    for (const c of mazeMoves(m, at)) if (!seen.has(c)) (seen.add(c), todo.push(c));
  }
  return false;
}

describe('puzzles et labyrinthes des 8-12 ans', () => {
  it.each(['logic-puzzle', 'sc-puzzle-cm', 'en-puzzle-cm'])('%s : 6, 9 puis 12 morceaux', (id) => {
    for (const [d, pieces] of [[1, 6], [2, 9], [3, 12]] as const)
      for (let s = 1; s <= 20; s++) {
        const ex = generate(templates.find((t) => t.id === id)!, d, s, 't');
        const v = view(ex);
        expect(v.cards).toHaveLength(pieces);
        expect(validate(ex, v.cards!.map((c) => `${c.id}:${c.id}`).join(',')).correct).toBe(true);
        expect(v.cards!.every((c, i) => c.id === String(i))).toBe(false);
      }
  });
  it('les labyrinthes grandissent avec la difficulté (5×5 à 8×8)', () => {
    const t = templates.find((x) => x.id === 'logic-maze')!;
    expect(view(generate(t, 1, 3, 't')).maze!.cols).toBe(5);
    const sizes = Array.from({ length: 30 }, (_, i) => view(generate(t, 4, i + 1, 't')).maze!.cols);
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(5);
    expect(Math.max(...sizes)).toBe(8);
  });
});
