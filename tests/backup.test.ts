import 'fake-indexeddb/auto';
import { beforeEach, expect, it } from 'vitest';
import { childAttempts, createFamily, db, deleteAll, exportData, mergeData } from '../src/lib/db';
import { KEEP, autoSnapshot, listSnapshots, restoreSnapshot, takeSnapshot } from '../src/lib/snapshots';
import { DAY } from '../src/engine/time';
import { attempt } from './helpers';

beforeEach(async () => {
  await deleteAll();
  await db.snapshots.clear();
  await createFamily('1234', [{ displayName: 'A', birthYear: 2016, schoolLevel: 'CM2' }]);
});

it('fusionne deux appareils : union des essais, idempotente, sans toucher aux réglages locaux', async () => {
  const [a] = await db.children.toArray();
  await db.children.update(a.id, { dailyGoalMin: 30 });
  const shared = attempt({ childId: a.id });
  await db.attempts.add(shared);
  await db.sessions.add({ id: 's1', childId: a.id, startedAt: 1, durationMs: 1000 });
  const base = JSON.parse(await exportData());
  // L'autre appareil : même enfant (réglage différent), un essai de plus, une session plus longue, un nouvel enfant.
  const other = { ...base, children: [{ ...base.children[0], dailyGoalMin: 5 }, { id: 'c2', displayName: 'B', birthYear: 2020, schoolLevel: '' }], attempts: [shared, attempt({ childId: a.id }), attempt({ childId: 'c2' })], sessions: [{ id: 's1', childId: a.id, startedAt: 1, durationMs: 9000 }] };
  expect(await mergeData(JSON.stringify(other))).toEqual({ attempts: 2, children: 1 });
  expect(await mergeData(JSON.stringify(other))).toEqual({ attempts: 0, children: 0 });
  expect(await childAttempts(a.id)).toHaveLength(2);
  expect((await db.children.get(a.id))!.dailyGoalMin).toBe(30);
  expect(await db.children.count()).toBe(2);
  expect((await db.sessions.get('s1'))!.durationMs).toBe(9000);
  await expect(mergeData('{"app":"x"}')).rejects.toThrow();
});

it('copies locales : une par jour, 5 gardées, restauration réversible', async () => {
  const [a] = await db.children.toArray();
  expect(await autoSnapshot(1000)).toBe(false); // rien à protéger
  await db.attempts.add(attempt({ childId: a.id }));
  expect(await autoSnapshot(1000)).toBe(true);
  expect(await autoSnapshot(1000 + DAY / 2)).toBe(false);
  for (let i = 0; i < 8; i++) await takeSnapshot('manual', 2 * DAY + i);
  expect(await listSnapshots()).toHaveLength(KEEP);
  const first = (await listSnapshots())[0];
  await db.attempts.clear();
  await restoreSnapshot(first.id);
  expect(await db.attempts.count()).toBe(1);
  expect((await listSnapshots()).some((s) => s.label === 'before-restore')).toBe(true);
});
