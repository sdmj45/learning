import 'fake-indexeddb/auto';
import { beforeEach, expect, it } from 'vitest';
import { childAttempts, createFamily, db, deleteAll, deleteHistory, exportChild, exportData, hashPin, importChild, importData, createRecoveryCode, checkRecoveryCode, setParentPin } from '../src/lib/db';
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

it('exporte un profil et le réimporte sans doublon ni effet sur les autres', async () => {
  const [a, b] = await db.children.toArray();
  await db.children.update(a.id, { code: '1111', avatar: '🦊' });
  await db.attempts.bulkAdd([attempt({ childId: a.id }), attempt({ childId: b.id })]);
  const bundle = await exportChild(a.id);
  expect(JSON.parse(bundle).attempts).toHaveLength(1);
  await deleteHistory(a.id);
  await db.children.delete(a.id);
  await db.children.update(b.id, { code: '1111' });
  await importChild(bundle);
  await importChild(bundle);
  expect(await childAttempts(a.id)).toHaveLength(1);
  expect(await childAttempts(b.id)).toHaveLength(1);
  const back = (await db.children.get(a.id))!;
  expect([back.avatar, back.code]).toEqual(['🦊', undefined]);
  await expect(importChild(await exportData())).rejects.toThrow();
});

it('code de récupération : vérifie sans le stocker en clair, puis permet de changer le code parent', async () => {
  const code = await createRecoveryCode();
  expect(code).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  expect(await checkRecoveryCode(code.toLowerCase().replace('-', ' '))).toBe(true);
  expect(await checkRecoveryCode('AAAA-AAAA')).toBe(false);
  expect(JSON.stringify(await db.family.get('family'))).not.toContain(code.replace('-', ''));
  await setParentPin('4321');
  const f = (await db.family.get('family'))!;
  expect(f.pinHash).toBe(await hashPin('4321', f.pinSalt));
  expect(await db.children.count()).toBe(2);
  await expect(setParentPin('12')).rejects.toThrow();
});
