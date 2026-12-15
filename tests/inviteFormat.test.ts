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
