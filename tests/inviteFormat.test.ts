import { expect, it, vi } from 'vitest';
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

import { inviteMail } from '../src/server/inviteMail';
import { passProducts, savePass, inviteProducts } from '../src/lib/softGate';

it('courriel : un code réservé au Code de la route pointe vers /code, un code Learn+Code mentionne les deux', () => {
  expect(inviteMail('AAAA-BBBB', 'fr', ['code']).text).toContain('learn.couyaya.com/code');
  expect(inviteMail('AAAA-BBBB', 'fr', ['code']).subject).toContain('Code de la route');
  expect(inviteMail('AAAA-BBBB', 'fr').text).not.toContain('/code');
  expect(inviteMail('AAAA-BBBB', 'en', ['learn', 'code']).text).toContain('Highway Code');
});

it('portail provisoire : codes inconnus refusés, produits cumulés sur l’appareil, ancienne valeur « 1 » = les deux', async () => {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) });
  expect(await inviteProducts('AAAAA-AAAAA')).toEqual([]);
  expect(passProducts()).toEqual([]);
  savePass(['learn']);
  expect(passProducts()).toEqual(['learn']);
  savePass(['code']);
  expect(passProducts()).toEqual(['learn', 'code']);
  store.set('couyaya.pass', '1');
  expect(passProducts()).toEqual(['learn', 'code']);
  vi.unstubAllGlobals();
});
