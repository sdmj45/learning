/** Mot de passe d'un enfant : 3 images dans l'ordre (petits) ou 4 chiffres. Seule l'empreinte est conservée ; les anciens codes en clair restent acceptés. */
import { hashPin, type Child } from './db';

export type SecretKind = 'pics' | 'digits';
export const SECRET_PICS = ['🐱', '🍎', '⭐', '🐶', '🚗', '🌈', '🐟', '🎈', '🌳'];
export const needLen = (kind: SecretKind) => (kind === 'pics' ? 3 : 4);
const YOUNG = new Set(['PS', 'MS', 'GS', 'CP']);

/** Images de PS à CP, chiffres à partir du CE1 ; sans classe, selon l'âge. */
export function defaultKind(child: Pick<Child, 'schoolLevel' | 'birthYear'>, year = new Date().getFullYear()): SecretKind {
  if (child.schoolLevel) return YOUNG.has(child.schoolLevel) ? 'pics' : 'digits';
  return year - child.birthYear <= 7 ? 'pics' : 'digits';
}
export const isHashed = (code?: string) => !!code?.startsWith('s1:');
/** Sorte de mot de passe posé (undefined : aucun). Un ancien code en clair compte pour 4 chiffres. */
export function kindOf(code?: string): SecretKind | undefined {
  if (!code) return undefined;
  const m = /^s1:(pics|digits):/.exec(code);
  return m ? (m[1] as SecretKind) : 'digits';
}
export const validSecret = (kind: SecretKind, value: string) => (kind === 'pics' ? /^[0-8]{3}$/.test(value) : /^\d{4}$/.test(value));

export async function makeSecret(kind: SecretKind, value: string): Promise<string> {
  if (!validSecret(kind, value)) throw new Error('invalid secret');
  const salt = crypto.randomUUID().slice(0, 8);
  return `s1:${kind}:${salt}:${await hashPin(value, salt)}`;
}
/** Vrai si la saisie correspond (ou s'il n'y a pas de mot de passe). */
export async function checkSecret(code: string | undefined, value: string): Promise<boolean> {
  if (!code) return true;
  if (!isHashed(code)) return code === value;
  const [, kind, salt, hash] = code.split(':');
  return validSecret(kind as SecretKind, value) && (await hashPin(value, salt)) === hash;
}
