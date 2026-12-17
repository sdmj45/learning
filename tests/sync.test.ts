import 'fake-indexeddb/auto';
import { beforeEach, expect, it, vi } from 'vitest';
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

it('sans profil enfant (usage Code de la route seul) : la progression part dans l’instantané et se fusionne à la réception', async () => {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) });
  await deleteAll();
  const { record, emptyProgress } = await import('../src/lib/code/engine');
  localStorage.setItem('couyaya.code.v1', JSON.stringify({ lang: 'fr', progress: record(emptyProgress(), 'q1', false, 1000) }));
  const payload = JSON.parse(await buildPayload());
  expect(payload.codeProgress.stats.q1.w).toBe(1);
  // autre appareil : réponse plus récente
  const remote = { ...payload, codeProgress: record(emptyProgress(), 'q1', true, 2000) };
  await mergeRemote(JSON.stringify(remote));
  const saved = JSON.parse(localStorage.getItem('couyaya.code.v1')!);
  expect(saved.progress.stats.q1.at).toBe(2000);
  expect(saved.progress.seen.q1).toBe(true);
  vi.unstubAllGlobals();
});

it('fiche enfant : la modification la plus récente l’emporte (mot de passe, mascotte), sans être re-datée à la fusion', async () => {
  const [a] = await db.children.toArray();
  expect(a.updatedAt).toBeGreaterThan(0); // posé à la création
  await db.children.update(a.id, { petName: 'Local' });
  const local = (await db.children.get(a.id))!;
  const base = JSON.parse(await exportData());
  const withChild = (patch: object) => JSON.stringify({ ...base, children: base.children.map((c: any) => (c.id === a.id ? { ...c, ...patch } : c)) });
  // plus ancien ou sans date : le local reste
  await mergeRemote(withChild({ petName: 'Vieux', updatedAt: local.updatedAt! - 1000 }));
  expect((await db.children.get(a.id))!.petName).toBe('Local');
  await mergeRemote(withChild({ petName: 'SansDate', updatedAt: undefined }));
  expect((await db.children.get(a.id))!.petName).toBe('Local');
  // plus récent : il remplace la fiche et garde sa date
  const later = local.updatedAt! + 5000;
  await mergeRemote(withChild({ petName: 'Distant', code: 's1:pics:abc:def', updatedAt: later }));
  const merged = (await db.children.get(a.id))!;
  expect(merged.petName).toBe('Distant');
  expect(merged.code).toBe('s1:pics:abc:def');
  expect(merged.updatedAt).toBe(later);
});
