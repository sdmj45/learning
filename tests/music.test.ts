import { expect, it } from 'vitest';
import { TRACKS } from '../src/lib/music';

it('propose plusieurs airs différents', () => {
  expect(TRACKS.length).toBeGreaterThan(3);
  expect(new Set(TRACKS.map((t) => t.notes.join())).size).toBe(TRACKS.length);
});
