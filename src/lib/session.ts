import { makeSecret, validSecret, type SecretKind } from './childSecret';
import { db } from './db';

/** Un seul enfant connecté à la fois ; fermer l'application le déconnecte. */
const KEY = 'learnnest-child';

export const currentChild = () => globalThis.sessionStorage?.getItem(KEY) ?? null;
export const login = (id: string) => sessionStorage.setItem(KEY, id);
export const logout = () => sessionStorage.removeItem(KEY);

/** Enregistre le mot de passe d'un enfant (seule l'empreinte est conservée). */
export async function setCode(id: string, value: string, kind: SecretKind = 'digits'): Promise<boolean> {
  if (!validSecret(kind, value)) return false;
  await db.children.update(id, { code: await makeSecret(kind, value) });
  return true;
}
