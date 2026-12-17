/**
 * Sauvegarde en ligne chiffrée sur l'appareil : le serveur ne reçoit qu'un blob illisible sans la phrase secrète du parent
 * (PBKDF2 → AES-GCM). La phrase ne quitte jamais l'appareil ; perdue, la sauvegarde est irrécupérable.
 */
const PREFIX = 'cyb1.';
const ITER = 250_000;
const enc = new TextEncoder();

const toB64 = (bytes: Uint8Array) => {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
};
const fromB64 = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Blob([bytes as BlobPart]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

async function keyFor(pass: string, salt: Uint8Array) {
  const base = await crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: salt as BufferSource, iterations: ITER, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

export async function encryptBackup(json: string, pass: string): Promise<string> {
  const packed = await pipe(enc.encode(json), new CompressionStream('gzip'));
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await keyFor(pass, salt), packed as BufferSource));
  const all = new Uint8Array(28 + cipher.length);
  all.set(salt, 0);
  all.set(iv, 16);
  all.set(cipher, 28);
  return PREFIX + toB64(all);
}

/** Lève une erreur si la phrase est mauvaise ou si la sauvegarde est abîmée. */
export async function decryptBackup(blob: string, pass: string): Promise<string> {
  if (!blob.startsWith(PREFIX)) throw new Error('format');
  const all = fromB64(blob.slice(PREFIX.length));
  const plain = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: all.subarray(16, 28) }, await keyFor(pass, all.subarray(0, 16)), all.subarray(28)));
  return new TextDecoder().decode(await pipe(plain, new DecompressionStream('gzip')));
}

/** Instantané de synchronisation (compressé, non chiffré par phrase : l'appareil est identifié par le compte). */
export async function packSync(json: string): Promise<string> {
  return 'cys1.' + toB64(await pipe(enc.encode(json), new CompressionStream('gzip')));
}
export async function unpackSync(blob: string): Promise<string> {
  if (!blob.startsWith('cys1.')) throw new Error('format');
  return new TextDecoder().decode(await pipe(fromB64(blob.slice(5)), new DecompressionStream('gzip')));
}
