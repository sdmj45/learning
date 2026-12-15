import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { beforeEach, expect, it, vi } from 'vitest';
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

let env: Env;
let verdict = true;
const verify = vi.fn();
const now = 1_800_000_000_000;
const post = (path: string, data: unknown) =>
  handle(new Request(`https://x.test${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) }), env, now);

beforeEach(() => {
  verdict = true;
  verify.mockReset();
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    if (String(url).includes('turnstile')) {
      verify(String(init?.body));
      return new Response(JSON.stringify({ success: verdict }), { status: 200 });
    }
    return new Response('{}', { status: 200 });
  });
  env = { DB: fakeD1(), GATE: 'on', ECHO_CODES: '1', ADMIN_EMAILS: 'boss@example.com', TURNSTILE_SITEKEY: 'site', TURNSTILE_SECRET: 'secret' };
});

it('le statut annonce la clé publique seulement si les deux clés sont configurées', async () => {
  const on = await handle(new Request('https://x.test/api/status'), env, now);
  expect(((await on.json()) as { captcha: string }).captcha).toBe('site');
  env = { ...env, TURNSTILE_SECRET: undefined };
  const off = await handle(new Request('https://x.test/api/status'), env, now);
  expect(((await off.json()) as { captcha: string }).captcha).toBe('');
});

it('demande de code : refusée sans jeton ou si Cloudflare refuse, acceptée avec un jeton valide', async () => {
  expect((await post('/api/auth/request', { email: 'boss@example.com' })).status).toBe(400);
  verdict = false;
  expect((await post('/api/auth/request', { email: 'boss@example.com', captcha: 'mauvais' })).status).toBe(400);
  verdict = true;
  const ok = await post('/api/auth/request', { email: 'boss@example.com', captcha: 'bon' });
  expect(ok.status).toBe(200);
  expect(verify).toHaveBeenCalled();
  expect(verify.mock.calls.at(-1)![0]).toContain('secret=secret');
});

it('sans clés Turnstile : aucun contrôle, comportement inchangé', async () => {
  env = { ...env, TURNSTILE_SITEKEY: undefined, TURNSTILE_SECRET: undefined };
  expect((await post('/api/auth/request', { email: 'boss@example.com' })).status).toBe(200);
  expect(verify).not.toHaveBeenCalled();
});

it('formulaire de contact : jeton exigé quand le contrôle est actif', async () => {
  env = { ...env, RESEND_API_KEY: 'k', MAIL_FROM: 'Couyaya <no-reply@couyaya.com>' };
  const form = { email: 'a@example.com', message: 'Bonjour, ceci est un message de test.', topic: 'question' };
  expect((await post('/api/contact', form)).status).toBe(400);
  expect((await post('/api/contact', { ...form, captcha: 'bon' })).status).toBe(200);
});
