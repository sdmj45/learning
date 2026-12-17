import type { SubjectPrefs } from '../engine/subjectPlan';
import Dexie, { type EntityTable } from 'dexie';
import { z } from 'zod';
import type { Grade } from '../engine/curriculum';
import type { Plan } from '../engine/plan';
import { dayKey } from '../engine/time';
import { recordDeletion } from './syncTomb';
import type { Attempt, MasteryState } from '../engine/types';

export interface Family {
  id: 'family';
  locale: string;
  pinSalt: string;
  pinHash: string;
  /** Code de récupération du code parent (haché) ; absent tant que le parent n'en a pas généré. */
  recoverySalt?: string;
  recoveryHash?: string;
  /** Ancienne limite quotidienne, plus appliquée ; gardée pour les sauvegardes existantes. */
  dailyLimitMin: number;
  lastBackupAt: number | null;
  /** Mots à ne jamais laisser lisibles dans une image envoyée (école, classe, ville…), en plus des prénoms. */
  sensitiveWords?: string[];
}
export type Interest = 'football' | 'animals' | 'space';
export const INTERESTS: Interest[] = ['football', 'animals', 'space'];
export interface Child {
  id: string;
  displayName: string;
  birthYear: number;
  schoolLevel: string;
  /** Cours d'anglais entièrement en anglais (par défaut) ou avec consignes en français. */
  englishImmersion?: boolean;
  /** Choisit la mascotte : Couyaya par défaut. */
  gender?: 'boy' | 'girl';
  /** Nom donné à la mascotte ; sinon Couyaya. */
  petName?: string;
  /** Thème des énoncés (football, animaux, espace) ; choisi par un parent, absent = énoncés neutres. */
  interest?: Interest;
  /** Image choisie pour entrer dans son profil (voir avatar.ts). */
  avatar?: string;
  /** Dernière modification de la fiche (ms) : à la synchronisation, la version la plus récente l'emporte. Posé automatiquement. */
  updatedAt?: number;
  /** Mot de passe facultatif, posé par un parent (3 images ou 4 chiffres, voir childSecret.ts : empreinte « s1:… » ; un ancien code en clair reste valable) : sans lui, toucher son image suffit. */
  code?: string;
  /** Minutes de jeu avant la pause, puis durée de la pause. */
  playMin?: number;
  /** Par matière : activée ou non, priorité dans le mélange du jour (absent = tout activé, priorité moyenne). */
  subjects?: SubjectPrefs;
  /** Part des questions (en %) faites à la voix seule, écran au repos ; 0 par défaut (la reconnaissance vocale et la voix de lecture ne sont pas assez fiables pour les enfants), réglable par le parent. */
  voiceShare?: number;
  /** Château : place des meubles et décors, par pièce (clé « room:1 », « room:2 »… ou « garden »), en % de l'image. */
  layout?: Record<string, { id: string; x: number; y: number }[]>;
  /** Boutique : accessoires achetés avec les étoiles, et ceux que Couyaya porte (voir engine/shop.ts). */
  owned?: string[];
  /** Prix payés à l'achat (étoiles) : une hausse de tarifs ne change pas le solde des objets déjà possédés. */
  paid?: Record<string, number>;
  /** Tenues enregistrées dans la garde-robe (jusqu'à trois). */
  outfits?: string[][];
  /** Dernier niveau de Couyaya déjà fêté. */
  seenLevel?: number;
  /** Cadeaux reçus des frères et sœurs. */
  received?: { from: string; emoji: string }[];
  worn?: string[];
  /** Carte du monde sans animations (tablettes lentes, enfants sensibles). */
  reduceMotion?: boolean;
  breakMin?: number;
  playMs?: number;
  lastPlayAt?: number;
  lockedUntil?: number;
  /** Niveau scolaire explicite ; sinon déduit de schoolLevel ou de l'âge. */
  grade?: Grade;
  /** Mode standard (par défaut) ou personnalisé, avec les souhaits de l'enfant en attente. */
  plan?: Plan;
}

export const playRule = (child: Child) => ({ playMin: child.playMin ?? 15, breakMin: child.breakMin ?? 10 });
export const voiceShare = (child: Child) => Math.min(60, Math.max(0, child.voiceShare ?? 0));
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

/** Copie complète locale (même format que l'export), gardée dans l'appareil pour pouvoir revenir en arrière. */
export interface Snapshot {
  id: string;
  at: number;
  label: 'auto' | 'manual' | 'before-restore' | 'before-merge';
  json: string;
}

export const db = new Dexie('learnnest') as Dexie & {
  family: EntityTable<Family, 'id'>;
  children: EntityTable<Child, 'id'>;
  attempts: EntityTable<Attempt, 'id'>;
  sessions: EntityTable<Session, 'id'>;
  overrides: EntityTable<Override, 'id'>;
  baselines: EntityTable<BaselineRow, 'id'>;
  snapshots: EntityTable<Snapshot, 'id'>;
};
db.version(1).stores({
  family: 'id',
  children: 'id',
  attempts: 'id, childId',
  sessions: 'id, childId',
  overrides: 'id, childId'
});
db.version(2).stores({ baselines: 'id, childId' });
db.version(3).stores({ snapshots: 'id, at' });

/** Pendant l'écriture de données venant d'un autre appareil, on garde leur date de modification au lieu d'en poser une nouvelle. */
let keepStamp = false;
db.children.hook('creating', (_key, row) => {
  if (!keepStamp && row.updatedAt === undefined) row.updatedAt = Date.now();
});
db.children.hook('updating', (mods) => (keepStamp || 'updatedAt' in mods ? undefined : { updatedAt: Date.now() }));

export async function hashPin(pin: string, salt: string): Promise<string> {
  const data = new TextEncoder().encode(`${salt}:${pin}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

const RECOVERY_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const normRecovery = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, '');

/** Génère un nouveau code de récupération « XXXX-XXXX » (rendu une seule fois ; seul son hachage est gardé). */
export async function createRecoveryCode(): Promise<string> {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  const raw = Array.from(bytes, (b) => RECOVERY_CHARS[b % RECOVERY_CHARS.length]).join('');
  const salt = crypto.randomUUID();
  await db.family.update('family', { recoverySalt: salt, recoveryHash: await hashPin(raw, salt) });
  return `${raw.slice(0, 4)}-${raw.slice(4)}`;
}

export async function checkRecoveryCode(code: string): Promise<boolean> {
  const f = await db.family.get('family');
  return !!f?.recoverySalt && !!f.recoveryHash && (await hashPin(normRecovery(code), f.recoverySalt)) === f.recoveryHash;
}

/** Change le code parent (4 chiffres). Les données des enfants ne sont pas touchées. */
export async function setParentPin(pin: string) {
  if (!/^\d{4}$/.test(pin)) throw new Error('PIN invalide');
  const salt = crypto.randomUUID();
  await db.family.update('family', { pinSalt: salt, pinHash: await hashPin(pin, salt) });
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
  recordDeletion(id, false);
  await db.children.delete(id);
}

export const childAttempts = (childId: string) => db.attempts.where({ childId }).sortBy('at');

export async function todayMs(childId: string, now = Date.now()): Promise<number> {
  const sessions = await db.sessions.where({ childId }).toArray();
  return sessions.filter((s) => dayKey(s.startedAt) === dayKey(now)).reduce((sum, s) => sum + s.durationMs, 0);
}

/** Les copies locales contiennent l'ancien historique : une suppression les efface aussi. */
export async function deleteHistory(childId: string) {
  recordDeletion(childId, true);
  await db.transaction('rw', db.attempts, db.sessions, db.overrides, db.baselines, db.snapshots, async () => {
    await db.snapshots.clear();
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

/** Fichiers d'une version plus ancienne remis au format courant (v1 est le format actuel). */
export function migrateBackup(raw: unknown): unknown {
  return raw;
}

const childBundle = z.object({
  app: z.literal('learnnest'),
  version: z.literal(1),
  kind: z.literal('child'),
  child: z.looseObject({ id: z.string(), displayName: z.string(), birthYear: z.number() }),
  attempts: backupSchema.shape.attempts,
  sessions: z.array(childRow),
  overrides: z.array(row),
  baselines: z.array(childRow).default([])
});

const tables = () => [db.family, db.children, db.attempts, db.sessions, db.overrides, db.baselines];

export async function exportData(): Promise<string> {
  const [family, children, attempts, sessions, overrides, baselines] = await Promise.all(tables().map((t) => t.toArray()));
  return JSON.stringify({ app: 'learnnest', version: 1, family, children, attempts, sessions, overrides, baselines });
}

/** Profil d'un seul enfant, pour le passer à un autre appareil sans toucher aux autres enfants. */
export async function exportChild(childId: string): Promise<string> {
  const child = await db.children.get(childId);
  if (!child) throw new Error('profil introuvable');
  const [attempts, sessions, overrides, baselines] = await Promise.all(
    [db.attempts, db.sessions, db.overrides, db.baselines].map((t) => (t as typeof db.attempts).where({ childId }).toArray())
  );
  return JSON.stringify({ app: 'learnnest', version: 1, kind: 'child', child, attempts, sessions, overrides, baselines });
}

/**
 * Ajoute (ou met à jour) un profil exporté. Les événements ont des identifiants uniques : les fusionner est sans risque.
 * Un code déjà pris par un autre enfant n'est pas repris.
 */
export async function importChild(json: string): Promise<string> {
  const data = childBundle.parse(migrateBackup(JSON.parse(json)));
  const child = data.child as unknown as Child;
  await db.transaction('rw', tables(), async () => {
    const others = await db.children.toArray();
    if (child.code && others.some((c) => c.id !== child.id && c.code === child.code)) delete child.code;
    await db.children.put(child);
    await db.attempts.bulkPut(data.attempts as unknown as Attempt[]);
    await db.sessions.bulkPut(data.sessions as unknown as Session[]);
    await db.overrides.bulkPut(data.overrides as unknown as Override[]);
    await db.baselines.bulkPut(data.baselines as unknown as BaselineRow[]);
  });
  return child.id;
}

/**
 * Fusionne la sauvegarde d'un autre appareil sans rien effacer (synchronisation manuelle, sans serveur).
 * Les essais sont des événements immuables à identifiant unique : l'union est sûre et répétable.
 * Réglages locaux conservés ; temps de jeu : le plus long ; corrections et tests d'entrée : le plus récent.
 */
export async function mergeData(json: string): Promise<{ attempts: number; children: number }> {
  keepStamp = true;
  try {
    return await mergeDataNow(json);
  } finally {
    keepStamp = false;
  }
}
async function mergeDataNow(json: string): Promise<{ attempts: number; children: number }> {
  const data = backupSchema.parse(migrateBackup(JSON.parse(json)));
  let added = { attempts: 0, children: 0 };
  await db.transaction('rw', tables(), async () => {
    const children = await db.children.toArray();
    const known = new Set(children.map((c) => c.id));
    const mine = new Map(children.map((c) => [c.id, c]));
    const codes = new Set(children.map((c) => c.code).filter(Boolean));
    for (const c of data.children as unknown as Child[]) {
      if (known.has(c.id)) {
        // Fiche déjà présente : la version la plus récemment modifiée l'emporte (mot de passe, mascotte, boutique, réglages…).
        if ((c.updatedAt ?? 0) > (mine.get(c.id)?.updatedAt ?? 0)) await db.children.put(c);
        continue;
      }
      if (c.code && codes.has(c.code)) delete c.code;
      await db.children.add(c);
      added.children++;
    }
    const have = new Set(await db.attempts.toCollection().primaryKeys());
    const fresh = (data.attempts as unknown as Attempt[]).filter((a) => !have.has(a.id));
    await db.attempts.bulkAdd(fresh);
    added.attempts = fresh.length;
    const localSessions = new Map((await db.sessions.toArray()).map((x) => [x.id, x]));
    await db.sessions.bulkPut((data.sessions as unknown as Session[]).filter((x) => x.durationMs > (localSessions.get(x.id)?.durationMs ?? -1)));
    const newer = <T extends { id: string; at: number }>(local: T[], remote: T[]) => {
      const mine = new Map(local.map((x) => [x.id, x]));
      return remote.filter((x) => x.at > (mine.get(x.id)?.at ?? -1));
    };
    await db.overrides.bulkPut(newer(await db.overrides.toArray(), data.overrides as unknown as Override[]));
    await db.baselines.bulkPut(newer(await db.baselines.toArray(), data.baselines as unknown as BaselineRow[]));
  });
  return added;
}

/** Valide tout le fichier avant de toucher aux données, puis remplace en une transaction. */
export async function importData(json: string) {
  const data = backupSchema.parse(migrateBackup(JSON.parse(json)));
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
  for (const c of await db.children.toArray()) recordDeletion(c.id, false);
  await db.transaction('rw', [...tables(), db.snapshots], async () => {
    await db.snapshots.clear();
    for (const table of tables()) await table.clear();
  });
}
