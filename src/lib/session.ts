import { db, type Child } from './db';

/** Un seul enfant connecté à la fois ; fermer l'application le déconnecte. */
const KEY = 'learnnest-child';

export const currentChild = () => globalThis.sessionStorage?.getItem(KEY) ?? null;
export const login = (id: string) => sessionStorage.setItem(KEY, id);
export const logout = () => sessionStorage.removeItem(KEY);

/** Enregistre le code d'un enfant ; refusé s'il est déjà pris par un autre. */
export async function setCode(id: string, code: string): Promise<boolean> {
  if (!/^\d{4}$/.test(code)) return false;
  const others = await db.children.toArray();
  if (others.some((c: Child) => c.id !== id && c.code === code)) return false;
  await db.children.update(id, { code });
  return true;
}
