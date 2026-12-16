/** Portail provisoire côté interface (avant que le serveur de comptes soit configuré) : un code d'invitation débloque l'application.
 *  Les codes ne sont pas stockés en clair, seulement leur empreinte. C'est une barrière d'interface, pas une protection cryptographique :
 *  l'application est une page statique. Dès que le serveur impose son propre portail (GATE=on), celui-ci est désactivé. */
export const SOFT_GATE = true;
const SALT = 'couyaya-invite:';
const KEY = 'couyaya.pass';

export const INVITE_HASHES = [
  "72bf269271ab70e8c358f5a5e847d470c5c90467fedc22de7d9de3e6e151b3ef",
  "8ece337c741229fb4ab94a681845680fc1f520ca980f100878adef1a0a97e1ff",
  "2ae16cba85798aca83648a69d792fa19a9b14a51f69fd37aac2e477eacfad516",
  "168c71881de4804109805dffca748763bb9ebbf758a323830d5b3c6edcc11451",
  "6be04f4e606973e9f983288c2fd94b97b5a5f7b664f3a075874a2359a00c1ef3",
  "74147268211b5b369fb8d85d253449d3f33dc29621bc920eb00fc1fc2aab49a8"
];

/** Mise en forme à la saisie : majuscules, sans espaces ni signes, tiret ajouté tout seul (XXXXX-XXXXX, ou XXXX-XXXX si le tiret est tapé après 4 caractères). */
export function formatInvite(raw: string): string {
  const clean = raw.toUpperCase().replace(/[^A-Z0-9-]/g, '');
  const dash = clean.indexOf('-');
  const letters = clean.replace(/-/g, '').slice(0, 10);
  const cut = dash === 4 ? 4 : 5;
  if (letters.length > cut) return `${letters.slice(0, cut)}-${letters.slice(cut)}`;
  return dash === letters.length && dash > 0 ? `${letters}-` : letters;
}

export const normalizeInvite = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, '');

export async function inviteHash(code: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(SALT + normalizeInvite(code)));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

export type Product = 'learn' | 'code';
export const ALL_PRODUCTS: Product[] = ['learn', 'code'];
/** Codes qui n'ouvrent qu'un produit (empreintes). Les codes de INVITE_HASHES ouvrent les deux. */
export const LEARN_ONLY_HASHES: string[] = [];
export const CODE_ONLY_HASHES: string[] = [];

/** Produits ouverts par un code d'invitation du portail provisoire ([] si le code est inconnu). */
export async function inviteProducts(code: string): Promise<Product[]> {
  const hash = await inviteHash(code);
  if (INVITE_HASHES.includes(hash)) return [...ALL_PRODUCTS];
  if (LEARN_ONLY_HASHES.includes(hash)) return ['learn'];
  if (CODE_ONLY_HASHES.includes(hash)) return ['code'];
  return [];
}
export const isValidInvite = async (code: string) => (await inviteProducts(code)).length > 0;

/** Produits déjà débloqués sur cet appareil (ancienne valeur « 1 » = les deux). */
export const passProducts = (): Product[] => {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw === '1') return [...ALL_PRODUCTS];
    const list = JSON.parse(raw ?? '[]') as unknown;
    return Array.isArray(list) ? ALL_PRODUCTS.filter((p) => list.includes(p)) : [];
  } catch {
    return [];
  }
};
export const hasPass = (product: Product = 'learn') => passProducts().includes(product);
export const savePass = (products: Product[] = ALL_PRODUCTS) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(ALL_PRODUCTS.filter((p) => products.includes(p) || passProducts().includes(p))));
  } catch {
    /* stockage indisponible */
  }
};
