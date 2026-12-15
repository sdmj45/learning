import { describe, expect, it } from 'vitest';
import { templates } from '../src/lib/content';
import { generate, validate, view } from '../src/modules';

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
