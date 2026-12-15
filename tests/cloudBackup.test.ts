import { expect, it } from 'vitest';
import { decryptBackup, encryptBackup } from '../src/lib/cloudBackup';

it('chiffre et déchiffre ; mauvaise phrase refusée ; le blob ne contient pas le texte clair', async () => {
  const json = JSON.stringify({ children: [{ displayName: 'Léa' }], attempts: Array(500).fill({ a: 'réponse' }) });
  const blob = await encryptBackup(json, 'phrase secrète');
  expect(blob.startsWith('cyb1.')).toBe(true);
  expect(atob(blob.slice(5))).not.toContain('Léa');
  expect(await decryptBackup(blob, 'phrase secrète')).toBe(json);
  await expect(decryptBackup(blob, 'autre')).rejects.toThrow();
  await expect(decryptBackup('clair', 'x')).rejects.toThrow();
});
