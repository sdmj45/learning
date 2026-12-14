import Dexie, { type EntityTable } from 'dexie';
import { z } from 'zod';
import type { Grade } from '../engine/curriculum';
import type { Plan } from '../engine/plan';
import { dayKey } from '../engine/time';
import type { Attempt, MasteryState } from '../engine/types';

export interface Family {
  id: 'family';
  locale: string;
  pinSalt: string;
  pinHash: string;
  /** Ancienne limite quotidienne, plus appliquée ; gardée pour les sauvegardes existantes. */
  dailyLimitMin: number;
  lastBackupAt: number | null;
}
export interface Child {
  id: string;
  displayName: string;
  birthYear: number;
  schoolLevel: string;
  /** Cours d'anglais entièrement en anglais (par défaut) ou avec consignes en français. */
  englishImmersion?: boolean;
  /** Choisit la mascotte : Pip pour un garçon, Pia pour une fille. */
  gender?: 'boy' | 'girl';
  /** Nom donné à la mascotte ; sinon Pip ou Pia. */
  petName?: string;
  /** Code choisi par l'enfant pour ouvrir son profil ; un parent peut le relire. */
  code?: string;
  /** Minutes de jeu avant la pause, puis durée de la pause. */
  playMin?: number;
  breakMin?: number;
  /** Objectif de jeu du jour (min) : un repère, jamais un blocage. */
  dailyGoalMin?: number;
  playMs?: number;
  lastPlayAt?: number;
  lockedUntil?: number;
  /** Niveau scolaire explicite ; sinon déduit de schoolLevel ou de l'âge. */
  grade?: Grade;
  /** Mode standard (par défaut) ou personnalisé, avec les souhaits de l'enfant en attente. */
  plan?: Plan;
}

export const playRule = (child: Child) => ({ playMin: child.playMin ?? 15, breakMin: child.breakMin ?? 10 });
export const goalMin = (child: Child) => child.dailyGoalMin ?? 20;
export interface Session {
  id: string;
  childId: string;
  startedAt: number;
  durationMs: number;
}
/** Correction manuelle d'un parent ; elle prime sur le calcul sans toucher aux essais. */
export interface Override {
  id: string;
  childId: string;
  conceptId: string;
  state: MasteryState;
  at: number;
}

/** Résultat du test d'entrée : point de départ de la carte de maîtrise. */
export interface BaselineRow {
  id: string;
  childId: string;
  conceptId: string;
  known: boolean;
  at: number;
}

export const db = new Dexie('learnnest') as Dexie & {
  family: EntityTable<Family, 'id'>;
  children: EntityTable<Child, 'id'>;
  attempts: EntityTable<Attempt, 'id'>;
  sessions: EntityTable<Session, 'id'>;
  overrides: EntityTable<Override, 'id'>;
  baselines: EntityTable<BaselineRow, 'id'>;
};
db.version(1).stores({
  family: 'id',
  children: 'id',
  attempts: 'id, childId',
  sessions: 'id, childId',
  overrides: 'id, childId'
});
db.version(2).stores({ baselines: 'id, childId' });

export async function hashPin(pin: string, salt: string): Promise<string> {
  const data = new TextEncoder().encode(`${salt}:${pin}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function createFamily(pin: string, children: Omit<Child, 'id'>[]) {
  const salt = crypto.randomUUID();
  const pinHash = await hashPin(pin, salt);
  await db.transaction('rw', db.family, db.children, async () => {
    await db.family.put({ id: 'family', locale: 'fr', pinSalt: salt, pinHash, dailyLimitMin: 30, lastBackupAt: null });
    await db.children.bulkAdd(children.map((c) => ({ ...c, id: crypto.randomUUID() })));
  });
}

export async function addChild(child: Omit<Child, 'id'>) {
  await db.children.add({ ...child, id: crypto.randomUUID() });
}

/** Supprime le profil et tout son historique. */
export async function removeChild(id: string) {
  await deleteHistory(id);
  await db.children.delete(id);
}

export const childAttempts = (childId: string) => db.attempts.where({ childId }).sortBy('at');

export async function todayMs(childId: string, now = Date.now()): Promise<number> {
  const sessions = await db.sessions.where({ childId }).toArray();
  return sessions.filter((s) => dayKey(s.startedAt) === dayKey(now)).reduce((sum, s) => sum + s.durationMs, 0);
}

export async function deleteHistory(childId: string) {
  await db.transaction('rw', db.attempts, db.sessions, db.overrides, db.baselines, async () => {
    await db.attempts.where({ childId }).delete();
    await db.sessions.where({ childId }).delete();
    await db.overrides.where({ childId }).delete();
    await db.baselines.where({ childId }).delete();
  });
}

const row = z.looseObject({ id: z.string() });
const childRow = z.looseObject({ childId: z.string(), id: z.string() });
const backupSchema = z.object({
  app: z.literal('learnnest'),
  version: z.literal(1),
  family: z.array(z.looseObject({ id: z.literal('family'), pinSalt: z.string(), pinHash: z.string(), dailyLimitMin: z.number() })).length(1),
  children: z.array(z.looseObject({ id: z.string(), displayName: z.string(), birthYear: z.number() })),
  attempts: z.array(
    z.looseObject({
      id: z.string(),
      childId: z.string(),
      conceptId: z.string(),
      instanceId: z.string(),
      stage: z.enum(['discover', 'practise', 'apply', 'reverse', 'challenge']),
      exercise: z.looseObject({ templateId: z.string() }),
      correct: z.boolean(),
      at: z.number()
    })
  ),
  sessions: z.array(childRow),
  overrides: z.array(row),
  baselines: z.array(childRow).default([])
});

const tables = () => [db.family, db.children, db.attempts, db.sessions, db.overrides, db.baselines];

export async function exportData(): Promise<string> {
  const [family, children, attempts, sessions, overrides, baselines] = await Promise.all(tables().map((t) => t.toArray()));
  return JSON.stringify({ app: 'learnnest', version: 1, family, children, attempts, sessions, overrides, baselines });
}

/** Valide tout le fichier avant de toucher aux données, puis remplace en une transaction. */
export async function importData(json: string) {
  const data = backupSchema.parse(JSON.parse(json));
  await db.transaction('rw', tables(), async () => {
    for (const table of tables()) await table.clear();
    await db.family.bulkAdd(data.family as unknown as Family[]);
    await db.children.bulkAdd(data.children as unknown as Child[]);
    await db.attempts.bulkAdd(data.attempts as unknown as Attempt[]);
    await db.sessions.bulkAdd(data.sessions as unknown as Session[]);
    await db.overrides.bulkAdd(data.overrides as unknown as Override[]);
    await db.baselines.bulkAdd(data.baselines as unknown as BaselineRow[]);
  });
}

export async function deleteAll() {
  await db.transaction('rw', tables(), async () => {
    for (const table of tables()) await table.clear();
  });
}
