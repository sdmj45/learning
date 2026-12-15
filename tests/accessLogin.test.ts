import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { handle, type D1, type Env } from '../src/server/api';

function fakeD1(): D1 {
  const sqlite = new DatabaseSync(':memory:');
  for (const f of ['0001_init', '0002_beta', '0003_security', '0004_tokens', '0005_plans', '0006_quota_alerts']) sqlite.exec(readFileSync(`migrations/${f}.sql`, 'utf8'));
  const statement = (sql: string, values: unknown[] = []): ReturnType<D1['prepare']> => ({
    bind: (...v: unknown[]) => statement(sql, v),
    first: async <T>() => ((sqlite.prepare(sql).get(...(values as never[])) as T | undefined) ?? null),
    all: async <T>() => ({ results: sqlite.prepare(sql).all(...(values as never[])) as T[] }),
    run: async () => ({ meta: { changes: Number(sqlite.prepare(sql).run(...(values as never[])).changes) } })
  });
  return { prepare: (sql: string) => statement(sql) };
}

const TEAM = 'team.cloudflareaccess.com';
const AUD = 'aud-123';
const now = 1_800_000_000_000;
const alg = { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' } as const;
const b64 = (data: string | ArrayBuffer) => Buffer.from(typeof data === 'string' ? data : new Uint8Array(data)).toString('base64url');

let good: CryptoKeyPair;
let other: CryptoKeyPair;
let env: Env;

async function jwt(pair: CryptoKeyPair, claims: Record<string, unknown> = {}) {
  const head = b64(JSON.stringify({ alg: 'RS256', kid: 'k1' }));
  const body = b64(JSON.stringify({ iss: `https://${TEAM}`, aud: [AUD], email: 'boss@example.com', exp: now / 1000 + 600, ...claims }));
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', pair.privateKey, new TextEncoder().encode(`${head}.${body}`));
  return `${head}.${body}.${b64(sig)}`;
}
const session = (token?: string) =>
  handle(new Request('https://x.test/api/admin/session', { method: 'POST', headers: token ? { 'cf-access-jwt-assertion': token } : {} }), env, now);

beforeAll(async () => {
  good = (await crypto.subtle.generateKey(alg, true, ['sign', 'verify'])) as CryptoKeyPair;
  other = (await crypto.subtle.generateKey(alg, true, ['sign', 'verify'])) as CryptoKeyPair;
  const jwk = { ...(await crypto.subtle.exportKey('jwk', good.publicKey)), kid: 'k1' };
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ keys: [jwk] }), { status: 200 })));
});
beforeEach(() => {
  env = { DB: fakeD1(), GATE: 'on', ADMIN_EMAILS: 'boss@example.com', ACCESS_TEAM_DOMAIN: TEAM, ACCESS_AUD: AUD };
});

it('un jeton Access valide donne une session administrateur', async () => {
  const response = await session(await jwt(good));
  expect(response.status).toBe(200);
  expect(response.headers.get('set-cookie')).toContain('HttpOnly');
  expect(((await response.json()) as { admin: boolean }).admin).toBe(true);
});

it('refuse : sans jeton, expiré, mauvais AUD, mauvais émetteur, mauvaise signature, e-mail non administrateur', async () => {
  expect((await session()).status).toBe(403);
  expect((await session(await jwt(good, { exp: now / 1000 - 1 }))).status).toBe(403);
  expect((await session(await jwt(good, { aud: ['autre'] }))).status).toBe(403);
  expect((await session(await jwt(good, { iss: 'https://evil.example.com' }))).status).toBe(403);
  expect((await session(await jwt(other))).status).toBe(403);
  expect((await session(await jwt(good, { email: 'intrus@example.com' }))).status).toBe(403);
});

it('non configuré : 404, la connexion existante n’est pas touchée', async () => {
  env = { ...env, ACCESS_TEAM_DOMAIN: undefined, ACCESS_AUD: undefined };
  expect((await session(await jwt(good))).status).toBe(404);
});
