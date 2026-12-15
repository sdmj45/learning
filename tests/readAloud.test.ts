import { describe, expect, it } from 'vitest';
import { scoreReading, words } from '../src/engine/readAloud';
import { sentences } from '../src/lib/content/repeat';

describe('lecture à voix haute', () => {
  it('ignore casse et ponctuation', () => {
    expect(words("Hello, my name's Tom!")).toEqual(['hello', 'my', "name's", 'tom']);
    expect(scoreReading('I like red.', 'i LIKE red').stars).toBe(3);
  });
  it('marque en rouge les mots manquants ou faux, sans décaler le reste', () => {
    const r = scoreReading('I have two dogs', 'I two dogs');
    expect(r.words.map((w) => w.ok)).toEqual([true, false, true, true]);
    expect(r.stars).toBe(2);
    const wrong = scoreReading('This is a cat', 'this is a hat');
    expect(wrong.words.map((w) => w.ok)).toEqual([true, true, true, false]);
  });
  it('donne au moins une étoile si quelque chose est entendu, zéro sinon', () => {
    expect(scoreReading('This is a cat', 'banana').stars).toBe(1);
    expect(scoreReading('This is a cat', '').stars).toBe(0);
  });
  it('un mot en trop ne pénalise pas', () => {
    expect(scoreReading('I like red', 'um I like red').stars).toBe(3);
  });
  it('les phrases du contenu ont des mots', () => {
    for (const s of sentences) expect(words(s.text).length).toBeGreaterThan(1);
  });
});

import { resample16k } from '../src/lib/localRecognition';
it('resample16k : 48 kHz → 16 kHz garde la forme du signal', () => {
  const src = Float32Array.from({ length: 4800 }, (_, i) => Math.sin((i / 48000) * 2 * Math.PI * 100));
  const out = resample16k(src, 48000);
  expect(out.length).toBe(1600);
  expect(Math.abs(out[40] - Math.sin((40 / 16000) * 2 * Math.PI * 100))).toBeLessThan(0.02);
  expect(resample16k(src, 16000)).toBe(src);
});
