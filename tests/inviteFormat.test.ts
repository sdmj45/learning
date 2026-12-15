import { expect, it } from 'vitest';
import { formatInvite, isValidInvite, normalizeInvite } from '../src/lib/softGate';

it('formatInvite ajoute le tiret tout seul et accepte collage avec ou sans tiret', () => {
  expect(formatInvite('xy37b')).toBe('XY37B');
  expect(formatInvite('xy37bf')).toBe('XY37B-F');
  expect(formatInvite('xy37bfwk5z')).toBe('XY37B-FWK5Z');
  expect(formatInvite('XY37B-FWK5Z')).toBe('XY37B-FWK5Z');
  expect(formatInvite(' xy37b fwk5z extra')).toBe('XY37B-FWK5Z');
  expect(formatInvite('ABCD-EFGH')).toBe('ABCD-EFGH');
  expect(formatInvite('ABCD-')).toBe('ABCD-');
  expect(formatInvite('')).toBe('');
  expect(formatInvite('XY37B-FWK5Z').length).toBe(11);
});

it('normalizeInvite ignore tirets, espaces et casse', () => {
  expect(normalizeInvite('xy37b-fwk5z')).toBe(normalizeInvite(' XY37B FWK5Z '));
});

it('une valeur inconnue n’est pas acceptée', async () => {
  expect(await isValidInvite('AAAAA-AAAAA')).toBe(false);
});

import { handle } from '../src/server/api';
import { describe as d2, it as i2, expect as e2 } from 'vitest';
d2('handle robustesse', () => {
  i2('répond en JSON 500 si la base lève une exception', async () => {
    const db = { prepare() { throw new Error('no such table'); } } as never;
    const r = await handle(new Request('https://x.test/api/auth/request', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'a@b.fr', invite: 'ABCD-EFGH' }) }), { DB: db } as never);
    e2(r.status).toBeGreaterThanOrEqual(500);
    e2(((await r.json()) as { error?: string }).error).toBeTruthy();
  });
});
