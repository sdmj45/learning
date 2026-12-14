import { expect, it } from 'vitest';
import { AVATARS, avatarOf } from '../src/lib/avatar';

it('l’image choisie prime ; sinon repli selon le genre', () => {
  expect(avatarOf({ avatar: '🦊' })).toBe('🦊');
  expect(avatarOf({ gender: 'girl' })).toBe('👧');
  expect(avatarOf({})).toBe('👦');
  expect(new Set(AVATARS).size).toBe(AVATARS.length);
});
