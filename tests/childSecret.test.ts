import 'fake-indexeddb/auto';
import { expect, it } from 'vitest';
import { checkSecret, defaultKind, isHashed, kindOf, makeSecret, needLen, validSecret } from '../src/lib/childSecret';

it('images de PS à CP, chiffres ensuite ; sans classe selon l’âge', () => {
  for (const l of ['PS', 'MS', 'GS', 'CP']) expect(defaultKind({ schoolLevel: l, birthYear: 2018 })).toBe('pics');
  for (const l of ['CE1', 'CM2', '6e']) expect(defaultKind({ schoolLevel: l, birthYear: 2016 })).toBe('digits');
  expect(defaultKind({ schoolLevel: '', birthYear: 2021 }, 2026)).toBe('pics');
  expect(defaultKind({ schoolLevel: '', birthYear: 2014 }, 2026)).toBe('digits');
  expect(needLen('pics')).toBe(3);
  expect(needLen('digits')).toBe(4);
});
it('seule l’empreinte est stockée et la vérification respecte l’ordre', async () => {
  const code = await makeSecret('pics', '042');
  expect(isHashed(code)).toBe(true);
  expect(code.split(':')).not.toContain('042');
  expect(kindOf(code)).toBe('pics');
  expect(await checkSecret(code, '042')).toBe(true);
  expect(await checkSecret(code, '240')).toBe(false);
  const digits = await makeSecret('digits', '1234');
  expect(await checkSecret(digits, '1234')).toBe(true);
  expect(await checkSecret(digits, '1235')).toBe(false);
  expect(await makeSecret('digits', '1234')).not.toBe(digits); // sel aléatoire
});
it('ancien code en clair toujours accepté ; pas de mot de passe = accès libre ; valeurs invalides refusées', async () => {
  expect(kindOf('1234')).toBe('digits');
  expect(await checkSecret('1234', '1234')).toBe(true);
  expect(await checkSecret('1234', '4321')).toBe(false);
  expect(await checkSecret(undefined, '')).toBe(true);
  expect(validSecret('pics', '049')).toBe(false);
  expect(validSecret('pics', '04')).toBe(false);
  expect(validSecret('digits', '12a4')).toBe(false);
  await expect(makeSecret('pics', '999')).rejects.toThrow();
});
