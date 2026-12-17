/** Suppressions à propager aux autres appareils : sans cela, la fusion ferait revenir un enfant ou un historique effacé. */
export interface Tomb {
  /** Identifiant de l'enfant. */
  c: string;
  at: number;
  /** 1 : seul l'historique est effacé ; 0 : le profil entier. */
  h: 0 | 1;
}
const KEY = 'couyaya.sync.tomb';
const KEEP_MS = 180 * 86_400_000;

export function loadTombs(now = Date.now()): Tomb[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? '[]') as Tomb[];
    return Array.isArray(list) ? list.filter((t) => t && typeof t.c === 'string' && now - t.at < KEEP_MS).slice(-300) : [];
  } catch {
    return [];
  }
}
export function saveTombs(list: Tomb[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list.slice(-300)));
  } catch {
    /* stockage indisponible */
  }
}
/** Retient une suppression (appelé par db.ts, que la synchronisation soit active ou non). */
export function recordDeletion(childId: string, historyOnly: boolean, at = Date.now()) {
  saveTombs([...loadTombs(at), { c: childId, at, h: historyOnly ? 1 : 0 }]);
}
/** Union de deux listes (garde la plus récente par enfant et par type). */
export function unionTombs(a: Tomb[], b: Tomb[]): Tomb[] {
  const map = new Map<string, Tomb>();
  for (const t of [...a, ...b]) {
    const k = `${t.c}:${t.h}`;
    if (!map.has(k) || map.get(k)!.at < t.at) map.set(k, t);
  }
  return [...map.values()];
}
