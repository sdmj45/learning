import { expect, it } from 'vitest';
import { SHARE_TEXT, shareLinks } from '../src/lib/share';

it('liens de partage : vers /decouvrir, encodés, sans suivi', () => {
  const l = shareLinks('https://learn.couyaya.com');
  expect(l.url).toBe('https://learn.couyaya.com/decouvrir');
  expect(decodeURIComponent(l.whatsapp.split('text=')[1])).toContain(l.url);
  expect(l.facebook).toContain(encodeURIComponent(l.url));
  expect(l.email.startsWith('mailto:?subject=')).toBe(true);
  expect(SHARE_TEXT).toMatch(/code d'invitation/);
  for (const link of Object.values(l)) expect(link).not.toMatch(/utm_|fbclid/);
});
