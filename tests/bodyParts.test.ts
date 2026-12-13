import { expect, it } from 'vitest';
import { BODY_PARTS } from '../src/lib/bodyParts';
import { locales } from '../src/lib/i18n';

it('chaque mot illustré existe dans les textes', () => {
  for (const key of Object.keys(BODY_PARTS)) expect(locales.fr).toHaveProperty([key]);
});
