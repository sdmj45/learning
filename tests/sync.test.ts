import 'fake-indexeddb/auto';
import { beforeEach, expect, it } from 'vitest';
import { createFamily, db, deleteAll, exportData } from '../src/lib/db';
import { packSync, unpackSync } from '../src/lib/cloudBackup';
import { buildPayload, mergeRemote } from '../src/lib/sync.svelte';
import { attempt } from './helpers';

beforeEach(async () => {
  await deleteAll();
  await createFamily('1234', [{ displayName: 'A', birthYear: 2016, schoolLevel: 'CM2' }]);
});

it('l’instantané n’emporte pas le code parent et se compresse sans perte', async () => {
  const payload = JSON.parse(await buildPayload());
  expect(payload.family[0].pinHash).toBe('');
  const text = JSON.stringify(payload);
  expect(await unpackSync(await packSync(text))).toBe(text);
});

it('la fusion applique les suppressions reçues : le profil effacé ailleurs ne revient pas', async () => {
  const [a] = await db.children.toArray();
  await db.attempts.add(attempt({ childId: a.id, at: 1000 }));
  const base = JSON.parse(await exportData());
  const remote = { ...base, tomb: [{ c: a.id, at: 5000, h: 0 }] };
  await mergeRemote(JSON.stringify(remote));
  expect(await db.children.count()).toBe(0);
  expect(await db.attempts.count()).toBe(0);
});

it('suppression d’historique : les essais plus récents sont gardés', async () => {
  const [a] = await db.children.toArray();
  await db.attempts.bulkAdd([attempt({ childId: a.id, at: 1000 }), attempt({ childId: a.id, at: 9000 })]);
  const base = JSON.parse(await exportData());
  await mergeRemote(JSON.stringify({ ...base, tomb: [{ c: a.id, at: 5000, h: 1 }] }));
  expect(await db.children.count()).toBe(1);
  expect((await db.attempts.toArray()).map((x) => x.at)).toEqual([9000]);
});
