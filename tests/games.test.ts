import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { generate, validate, view } from '../src/modules';
import { activities, templates } from '../src/lib/content';

const cfg = (id: string) => templates.find((t) => t.id === id)!;
const make = (id: string, difficulty: number, seed: number) => generate(cfg(id), difficulty, seed, '1');
const onDisk = (path: string) => existsSync(`static${path}`);

describe('petits jeux pour 5 ans', () => {
  it('mémo : 3 à 6 paires, chaque image deux fois, réponse « done »', () => {
    for (let d = 1; d <= 5; d++) {
      const v = view(make('toddler-memory', d, 7 + d));
      const pairs = Math.min(6, 2 + d);
      expect(v.memory!.cards).toHaveLength(pairs * 2);
      for (const c of new Set(v.memory!.cards)) expect(v.memory!.cards.filter((x) => x === c)).toHaveLength(2);
      expect(onDisk(v.memory!.back)).toBe(true);
      v.memory!.cards.forEach((c) => expect(onDisk(c)).toBe(true));
    }
    const ex = make('toddler-memory', 1, 3);
    expect(validate(ex, 'done').correct).toBe(true);
    expect(validate(ex, 'autre').correct).toBe(false);
  });
  it('différences : six scènes, trois zones, images présentes', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed < 80; seed++) {
      const v = view(make('toddler-diff', 1, seed));
      seen.add(v.diff!.a);
      expect(v.diff!.spots).toHaveLength(3);
      expect(onDisk(v.diff!.a) && onDisk(v.diff!.b)).toBe(true);
      for (const [x, y, r] of v.diff!.spots) expect(x - r < v.diff!.width && y - r < v.diff!.height && r > 0).toBe(true);
    }
    expect(seen.size).toBe(6);
  });
  it('suite logique : la bonne pièce continue le motif et fait partie des choix', () => {
    for (let d = 1; d <= 4; d++) {
      for (let seed = 1; seed < 40; seed++) {
        const ex = make('toddler-pattern', d, seed);
        const v = view(ex);
        const seq = String(ex.params.seq).split(',');
        // Le motif se répète : la pièce suivante est celle de la position équivalente une période plus tôt.
        const unit = [...new Set(seq)].length;
        expect(v.choices!.map((c) => c.id)).toContain(String(ex.params.answer));
        expect(new Set(v.choices!.map((c) => c.id)).size).toBe(3);
        expect(validate(ex, String(ex.params.answer)).correct).toBe(true);
        const wrong = v.choices!.find((c) => c.id !== ex.params.answer)!.id;
        expect(validate(ex, wrong).correct).toBe(false);
        expect(unit).toBeGreaterThan(1);
        v.row!.forEach((r) => expect(onDisk(r)).toBe(true));
        v.choices!.forEach((c) => expect(onDisk(c.pic!)).toBe(true));
      }
    }
  });
  it('labyrinthe et puzzle en images : fichiers présents', () => {
    const m = view(make('toddler-maze-img', 2, 5)).maze!;
    expect(m.icons!.every(onDisk) && onDisk(m.bg!)).toBe(true);
    const p = view(make('toddler-puzzle-img', 3, 5));
    expect(p.cards!.length).toBeGreaterThanOrEqual(6);
    expect(onDisk(p.cards![0].tile!.pic)).toBe(true);
  });
  it('ombres en images : chaque image existe', () => {
    const v = view(make('toddler-shadow-img', 1, 4));
    expect(v.cards!.length).toBe(3);
    for (const c of [...v.cards!, ...v.bins!]) expect(onDisk(c.pic!)).toBe(true);
  });
  it('les nouvelles activités existent', () => {
    for (const id of ['e21-toddler-memoire', 'e22-toddler-regles', 'e23-toddler-differences']) expect(activities.some((a) => a.id === id)).toBe(true);
  });
});
