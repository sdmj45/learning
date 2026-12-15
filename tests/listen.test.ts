import { expect, it } from 'vitest';
import { templates } from '../src/lib/content';
import { generate, validate, view } from '../src/modules';

const make = (id: string, seed: number) => generate(templates.find((t) => t.id === id)!, 1, seed, 'test');

it('dictée : texte lu, jamais affiché ; une seule bonne écriture', () => {
  for (let seed = 0; seed < 120; seed++) {
    const ex = make('fr-dictee', seed);
    const v = view(ex);
    expect(v.say).toBeTruthy();
    expect(v.listen).toBe(true);
    expect(v.choices).toHaveLength(3);
    const good = v.choices!.filter((c) => validate(ex, c.id).correct);
    expect(good).toHaveLength(1);
    expect(good[0].label).toBe(v.say);
  }
});

it('écoute en anglais : le mot est lu mais pas écrit ; une seule bonne image', () => {
  for (let seed = 0; seed < 120; seed++) {
    const ex = make('en-listen', seed);
    const v = view(ex);
    expect(v.foreign).toBeTruthy();
    expect(v.listen).toBe(true);
    expect(v.choices!.filter((c) => validate(ex, c.id).correct)).toHaveLength(1);
  }
});

it('les autres questions restent affichées', () => {
  expect(view(make('en-colours', 1)).listen).toBe(false);
});
