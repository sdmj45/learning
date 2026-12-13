import 'fake-indexeddb/auto';
import { beforeEach, expect, it } from 'vitest';
import { childAttempts, createFamily, db, deleteAll, deleteHistory, exportData, hashPin, importData } from '../src/lib/db';
import { attempt } from './helpers';

beforeEach(async () => {
  await deleteAll();
  await createFamily('1234', [
    { displayName: 'A', birthYear: 2016, schoolLevel: 'CM2' },
    { displayName: 'B', birthYear: 2021, schoolLevel: 'GS' }
  ]);
});

it('isole les données des deux enfants', async () => {
  const [a, b] = await db.children.toArray();
  await db.attempts.bulkAdd([attempt({ childId: a.id }), attempt({ childId: b.id })]);
  await deleteHistory(a.id);
  expect(await childAttempts(a.id)).toHaveLength(0);
  expect(await childAttempts(b.id)).toHaveLength(1);
});

it('ne stocke pas le code parent en clair', async () => {
  const family = (await db.family.get('family'))!;
  expect(family.pinHash).toBe(await hashPin('1234', family.pinSalt));
  expect(await exportData()).not.toContain('1234"');
});

it('exporte puis réimporte, et refuse un fichier invalide sans rien effacer', async () => {
  await db.attempts.add(attempt());
  const backup = await exportData();
  await deleteAll();
  await importData(backup);
  expect(await db.children.count()).toBe(2);
  expect(await db.attempts.count()).toBe(1);
  await expect(importData('{"app":"autre"}')).rejects.toThrow();
  expect(await db.children.count()).toBe(2);
});
