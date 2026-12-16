import { describe, expect, it } from 'vitest';
import { activities, concepts, missions, objectives, templates } from '../src/lib/content';
import { checkPack, findCycle } from '../src/lib/content/check';
import { locales } from '../src/lib/i18n';
import { journey } from '../src/engine/journey';
import { generate, validate, view } from '../src/modules';
import { templates as geometry } from '../src/modules/math-geometry/templates';
import { templates as toddler } from '../src/modules/toddler';
import { templates as college } from '../src/modules/college';

const implemented = { ...geometry, ...toddler, ...college };

describe('questions à choix', () => {
  it.each(templates.filter((t) => t.items))('$id : chaque tirage a exactement une bonne réponse', (config) => {
    for (let seed = 0; seed < 200; seed++) {
      const exercise = generate(config, 1, seed, 'test');
      const ids = view(exercise).choices!.map((c) => c.id);
      expect(ids.filter((id) => validate(exercise, id).correct)).toEqual(['0']);
    }
  });

  it('assez de questions pour une séance sans répétition', () => {
    for (const a of activities) {
      const items = templates.find((t) => t.id === a.templates[0])!.items;
      if (items) expect(items.length).toBeGreaterThanOrEqual(a.count);
    }
  });
});

it("le cours d'anglais a chaque consigne dans les deux langues", () => {
  const keys = activities
    .filter((a) => a.subject === 'english')
    .flatMap((a) => [`act.${a.id}`, ...a.templates.flatMap((t) => [`q.${t}`, `hint.${t}.1`, `hint.${t}.2`])]);
  for (const key of keys) {
    expect(locales.fr).toHaveProperty([key]);
    expect(locales.en).toHaveProperty([key]);
  }
});

it('chaque mission a tous ses textes', () => {
  for (const m of missions)
    for (const part of ['title', 'need', 1, 2, 3, 4, 5]) expect(locales.fr).toHaveProperty([`card.${m.id}.${part}`]);
});

describe('paquet de cours', () => {
  it('est cohérent et entièrement traduit en français', () => {
    const pack = { concepts: concepts.concepts.map((c) => c.id), edges: concepts.edges, templates, objectives, activities };
    expect(checkPack(pack, locales.fr, Object.keys(implemented))).toEqual([]);
  });

  it('contient au moins 15 notions et le parcours périmètre-aire en 8 étapes', () => {
    const math = concepts.concepts.filter((c) => /^(geo|eveil)\./.test(c.id));
    expect(math.length).toBeGreaterThanOrEqual(15);
    expect(math.length).toBeLessThanOrEqual(60);
    expect(activities.filter((a) => a.domain === 'geometrie' && a.wave === 1).map((a) => a.step)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it('détecte un cycle de prérequis', () => {
    const e = (from: string, to: string) => ({ from, to, type: 'prerequisite' });
    expect(findCycle([e('a', 'b'), e('b', 'c'), e('c', 'a')])).toEqual(['a', 'b', 'c', 'a']);
    expect(findCycle([e('a', 'b'), e('a', 'c'), e('b', 'c')])).toBeNull();
  });
});

it('les niveaux ajoutés viennent après les anciens, pour les deux âges', () => {
  for (const age of [7, 10]) {
    const suited = activities.filter((a) => age >= a.ageRange[0] && age <= a.ageRange[1]);
    const waves = journey(suited, []).levels.map((l) => l.activity.wave);
    expect(waves).toEqual([...waves].sort());
    expect(suited.some((a) => a.subject === 'history')).toBe(true);
  }
});
