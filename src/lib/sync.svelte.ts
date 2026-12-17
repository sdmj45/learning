/**
 * Synchronisation multi-appareils (facultative, activée par un parent). L'appareil reste la référence : le serveur ne garde
 * qu'un instantané compressé par compte (une seule ligne D1). Les écritures sont rares (voir `schedule`) et plafonnées côté serveur.
 */
import { account } from './account.svelte';
import { db, exportData, mergeData } from './db';
import { packSync, unpackSync } from './cloudBackup';
import { mergeProgress, migrateProgress } from './code/engine';
import { loadTombs, saveTombs, unionTombs, type Tomb } from './syncTomb';

const KEY = 'couyaya.sync';
const MIN_PUSH_MS = 10 * 60_000;
const LEAVE_MIN_MS = 2 * 60_000;
const IDLE_MS = 30_000;

export interface SyncState {
  /** null : le parent n'a encore rien décidé (la synchronisation démarre après l'information affichée une fois). */
  on: boolean | null;
  /** Dernière révision connue du serveur. */
  rev: number;
  /** Dernier envoi réussi, empreinte de ce qui a été envoyé. */
  lastPush: number;
  hash: string;
  /** Dernier échange réussi avec le serveur (envoi ou simple vérification). */
  lastSync: number;
  /** Intervalle minimal entre deux envois, imposé par le serveur (plus long quand le quota du jour approche). */
  minMin: number;
  /** Pas d'envoi avant cette date (pause du jour ou limite de fréquence). */
  holdUntil: number;
  mode: 'ok' | 'slow' | 'paused';
}
const FRESH: SyncState = { on: null, rev: 0, lastPush: 0, hash: '', lastSync: 0, minMin: 10, holdUntil: 0, mode: 'ok' };

export function loadSync(): SyncState {
  try {
    return { ...FRESH, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<SyncState>) };
  } catch {
    return { ...FRESH };
  }
}
function save(patch: Partial<SyncState>): SyncState {
  const next = { ...loadSync(), ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* stockage indisponible */
  }
  status.state = next;
  return next;
}
/** État affiché dans l'espace parents. */
export const status = $state({ state: FRESH as SyncState, busy: false, error: '', notice: false });

async function digest(text: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(d), (b) => b.toString(16).padStart(2, '0')).join('');
}

const CODE_KEY = 'couyaya.code.v1';
const readCode = (): { lang?: string; progress?: unknown } | undefined => {
  try {
    return JSON.parse(localStorage.getItem(CODE_KEY) ?? 'null') ?? undefined;
  } catch {
    return undefined;
  }
};
/** Fusionne la progression du Code de la route (stockée sur l'appareil) avec celle reçue. */
function mergeCode(remote: unknown) {
  if (!remote || typeof remote !== 'object') return;
  try {
    const mine = readCode() ?? {};
    const progress = mergeProgress(migrateProgress(mine.progress as never), migrateProgress(remote as never));
    localStorage.setItem(CODE_KEY, JSON.stringify({ ...mine, progress }));
  } catch {
    /* ignoré */
  }
}
/** À appeler après chaque réponse du Code de la route : programme un envoi (même règles de fréquence). */
export const touchCode = () => schedule();

/** Instantané à envoyer : données des enfants, sans le code parent (il ne quitte jamais l'appareil). */
export async function buildPayload(): Promise<string> {
  const data = JSON.parse(await exportData()) as Record<string, unknown>;
  data.family = [{ id: 'family', pinSalt: '', pinHash: '', dailyLimitMin: 30 }];
  data.tomb = loadTombs();
  const code = readCode();
  if (code?.progress) data.codeProgress = code.progress;
  return JSON.stringify(data);
}

/** Applique les suppressions reçues (les essais plus récents que la suppression sont gardés). */
export async function applyTombs(tombs: Tomb[]) {
  for (const t of tombs) {
    await db.transaction('rw', [db.children, db.attempts, db.sessions, db.overrides, db.baselines], async () => {
      if (!t.h) await db.children.delete(t.c);
      await db.attempts.where({ childId: t.c }).filter((x) => x.at <= t.at).delete();
      await db.sessions.where({ childId: t.c }).filter((x) => x.startedAt <= t.at).delete();
      await db.overrides.where({ childId: t.c }).filter((x) => x.at <= t.at).delete();
      await db.baselines.where({ childId: t.c }).filter((x) => x.at <= t.at).delete();
    });
  }
}

/** Fusionne un instantané reçu : union des essais, le plus récent l'emporte pour corrections et tests d'entrée. */
export async function mergeRemote(json: string) {
  const raw = JSON.parse(json) as { tomb?: Tomb[]; codeProgress?: unknown };
  mergeCode(raw.codeProgress);
  const remoteTombs = Array.isArray(raw.tomb) ? raw.tomb.filter((t) => t && typeof t.c === 'string') : [];
  const all = unionTombs(loadTombs(), remoteTombs);
  await mergeData(json);
  await applyTombs(all);
  saveTombs(all);
}

async function call(method: string, path: string, data?: unknown) {
  const response = await fetch(path, {
    method,
    headers: { 'content-type': 'application/json' },
    body: data === undefined ? undefined : JSON.stringify(data),
    signal: AbortSignal.timeout(15_000)
  });
  return { ok: response.ok, status: response.status, body: (await response.json().catch(() => ({}))) as Record<string, any> };
}

const nextMidnightUtc = (now: number) => (Math.floor(now / 86_400_000) + 1) * 86_400_000;
let running = false;

/** Un tour complet : récupérer les changements des autres appareils, fusionner, puis envoyer si besoin et si le quota le permet. */
export async function syncNow(opts: { force?: boolean; leaving?: boolean; now?: number } = {}): Promise<'off' | 'busy' | 'ok' | 'held' | 'paused' | 'error'> {
  let s = loadSync();
  if (!s.on) return 'off';
  if (!account.me || (typeof navigator !== 'undefined' && navigator.onLine === false)) return 'error';
  if (running) return 'busy';
  running = true;
  status.busy = true;
  status.error = '';
  const now = opts.now ?? Date.now();
  try {
    for (let attempt = 0; attempt < 2; attempt++) {
      const pull = await call('GET', `/api/sync?rev=${s.rev}`);
      if (pull.ok && !pull.body.same && typeof pull.body.data === 'string') {
        await mergeRemote(await unpackSync(pull.body.data));
        s = save({ rev: Number(pull.body.rev) || 0 });
      } else if (pull.status === 404) s = save({ rev: 0 });
      else if (!pull.ok) {
        status.error = String(pull.body.error ?? '');
        return 'error';
      }
      if (pull.body.mode) s = save({ mode: pull.body.mode, minMin: Number(pull.body.minMin) || s.minMin });

      const json = await buildPayload();
      const hash = await digest(json);
      s = save({ lastSync: now });
      if (hash === s.hash) return 'ok';
      const slow = s.mode === 'slow' ? s.minMin * 60_000 : 0;
      const gap = opts.leaving ? Math.max(LEAVE_MIN_MS, slow) : Math.max(MIN_PUSH_MS, s.minMin * 60_000);
      if (s.mode === 'paused') {
        save({ holdUntil: nextMidnightUtc(now) });
        return 'paused';
      }
      if (!opts.force && (now < s.holdUntil || now - s.lastPush < gap)) return 'held';

      const put = await call('PUT', '/api/sync', { data: await packSync(json), baseRev: s.rev });
      if (put.ok) {
        save({ rev: Number(put.body.rev) || s.rev + 1, lastPush: now, hash, holdUntil: 0, mode: put.body.mode ?? s.mode, minMin: Number(put.body.minMin) || s.minMin });
        return 'ok';
      }
      if (put.status === 409) {
        s = save({ rev: 0 }); // une autre tablette a envoyé entre-temps : relecture complète, fusion, nouvel essai
        continue;
      }
      if (put.status === 503 && put.body.paused) {
        save({ mode: 'paused', holdUntil: Number(put.body.resumeAt) || nextMidnightUtc(now) });
        return 'paused';
      }
      if (put.status === 429) {
        save({ holdUntil: now + (Number(put.body.retryAfter) || 30 * 60_000) });
        return 'held';
      }
      status.error = String(put.body.error ?? '');
      return 'error';
    }
    return 'error';
  } catch {
    return 'error';
  } finally {
    running = false;
    status.busy = false;
  }
}

/** Le parent a pris connaissance de l'information : la synchronisation est activée (désactivable à tout moment). */
export async function ackNotice() {
  save({ on: true, rev: 0, hash: '', lastPush: 0, holdUntil: 0 });
  status.notice = false;
  await syncNow({ force: true });
}

/** Active ou coupe la synchronisation. En coupant, `wipe` efface aussi la copie du serveur. */
export async function setSync(on: boolean, wipe = false): Promise<boolean> {
  if (on) {
    save({ on: true, rev: 0, hash: '', lastPush: 0, holdUntil: 0 });
    const r = await syncNow({ force: true });
    if (r === 'error') {
      save({ on: false });
      return false;
    }
    return true;
  }
  save({ on: false });
  clearTimer();
  if (wipe) {
    const r = await call('DELETE', '/api/sync').catch(() => null);
    save({ rev: 0, hash: '', lastPush: 0, lastSync: 0 });
    return !!r?.ok;
  }
  return true;
}

let timer: ReturnType<typeof setTimeout> | undefined;
const clearTimer = () => {
  if (timer) clearTimeout(timer);
  timer = undefined;
};
/** Programme un tour : 30 s après la dernière activité, mais jamais plus tôt que l'intervalle minimal depuis le dernier envoi. */
function schedule() {
  const s = loadSync();
  if (!s.on || timer) return;
  const at = Math.max(s.lastPush + Math.max(MIN_PUSH_MS, s.minMin * 60_000), s.holdUntil, Date.now() + IDLE_MS);
  timer = setTimeout(() => {
    timer = undefined;
    void syncNow().then((r) => r === 'held' && schedule());
  }, at - Date.now());
}

let started = false;
/** Branche les déclencheurs : ouverture, activité (essais, séances, profils), retour au premier plan, fermeture de la page. */
export function startSync() {
  status.state = loadSync();
  // Compte connecté, famille déjà créée, rien décidé : afficher l'information une fois (la synchronisation démarre ensuite).
  void db.family.count().then((n) => (status.notice = status.state.on === null && n > 0)).catch(() => {});
  if (started || typeof window === 'undefined') return;
  started = true;
  for (const table of [db.attempts, db.sessions, db.overrides, db.baselines, db.children]) {
    table.hook('creating', () => void schedule());
    table.hook('updating', () => void schedule());
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      if (Date.now() - loadSync().lastSync > LEAVE_MIN_MS) void syncNow({ leaving: true });
    }
    else if (Date.now() - loadSync().lastSync > MIN_PUSH_MS) void syncNow();
  });
  window.addEventListener('online', () => void syncNow());
  if (loadSync().on) void syncNow();
}
