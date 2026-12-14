import { db, exportData, importData, type Snapshot } from './db';
import { DAY } from '../engine/time';

/** Nombre de copies gardées dans l'appareil (les plus récentes). */
export const KEEP = 5;

export async function takeSnapshot(label: Snapshot['label'], now = Date.now()): Promise<Snapshot> {
  const snapshot: Snapshot = { id: crypto.randomUUID(), at: now, label, json: await exportData() };
  await db.snapshots.add(snapshot);
  const old = await db.snapshots.orderBy('at').reverse().offset(KEEP).primaryKeys();
  await db.snapshots.bulkDelete(old);
  return snapshot;
}

/** Une copie automatique par jour au plus, seulement s'il y a des données à protéger. */
export async function autoSnapshot(now = Date.now()): Promise<boolean> {
  if (!(await db.family.count()) || !(await db.attempts.count())) return false;
  const last = await db.snapshots.orderBy('at').last();
  if (last && now - last.at < DAY) return false;
  await takeSnapshot('auto', now);
  return true;
}

export const listSnapshots = () => db.snapshots.orderBy('at').reverse().toArray();

/** Revient à une copie ; l'état actuel est lui-même copié d'abord, pour pouvoir annuler. */
export async function restoreSnapshot(id: string): Promise<void> {
  const snapshot = await db.snapshots.get(id);
  if (!snapshot) throw new Error('copie introuvable');
  await takeSnapshot('before-restore');
  await importData(snapshot.json);
}
