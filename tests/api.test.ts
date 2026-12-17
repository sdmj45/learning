import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { beforeEach, expect, it, vi } from 'vitest';
import { handle, type D1, type Env } from '../src/server/api';

/** Petit D1 de test au-dessus de node:sqlite. */
function fakeD1(withProducts = true): D1 {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(readFileSync('migrations/0001_init.sql', 'utf8'));
  sqlite.exec(readFileSync('migrations/0002_beta.sql', 'utf8'));
  sqlite.exec(readFileSync('migrations/0003_security.sql', 'utf8'));
  sqlite.exec(readFileSync('migrations/0004_tokens.sql', 'utf8'));
  sqlite.exec(readFileSync('migrations/0005_plans.sql', 'utf8'));
  sqlite.exec(readFileSync('migrations/0006_quota_alerts.sql', 'utf8'));
  sqlite.exec(readFileSync('migrations/0007_code_waitlist.sql', 'utf8'));
  sqlite.exec(readFileSync('migrations/0008_invite_sent.sql', 'utf8'));
  if (withProducts) sqlite.exec(readFileSync('migrations/0009_product_access.sql', 'utf8'));
  sqlite.exec(readFileSync('migrations/0010_sync.sql', 'utf8'));
  sqlite.exec(readFileSync('migrations/0011_invite_requests.sql', 'utf8'));
  const statement = (sql: string, values: unknown[] = []): ReturnType<D1['prepare']> => ({
    bind: (...v: unknown[]) => statement(sql, v),
    first: async <T>() => ((sqlite.prepare(sql).get(...(values as never[])) as T | undefined) ?? null),
    all: async <T>() => ({ results: sqlite.prepare(sql).all(...(values as never[])) as T[] }),
    run: async () => ({ meta: { changes: Number(sqlite.prepare(sql).run(...(values as never[])).changes) } })
  });
  return { prepare: (sql: string) => statement(sql) };
}

let env: Env;
let now = 1_800_000_000_000;
beforeEach(() => {
  env = { DB: fakeD1(), GATE: 'on', ECHO_CODES: '1', ADMIN_EMAILS: 'boss@example.com', GEMINI_API_KEY: 'k', AI_DAILY_LIMIT: '2' };
});

let cookie = '';
async function call(path: string, data?: unknown, method = data === undefined ? 'GET' : 'POST') {
  const request = new Request(`https://x.test${path}`, {
    method,
    headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) },
    body: data === undefined ? undefined : JSON.stringify(data)
  });
  const response = await handle(request, env, now);
  const set = response.headers.get('set-cookie');
  if (set) cookie = set.split(';')[0].endsWith('=') ? '' : set.split(';')[0];
  return { status: response.status, body: (await response.json()) as Record<string, any> };
}
async function login(email: string, invite?: string) {
  const r = await call('/api/auth/request', { email, invite });
  if (r.status !== 200) return r;
  return call('/api/auth/verify', { email, code: r.body.code, invite });
}

it('statut : sans base, pas de portail ; avec base et GATE=on, portail actif', async () => {
  expect((await call('/api/status')).body).toEqual({ accounts: true, gate: true, mail: false, captcha: '' });
  env = { ...env, DB: undefined };
  expect((await call('/api/status')).body).toEqual({ accounts: false, gate: false, mail: false, captcha: '' });
  expect((await call('/api/me')).status).toBe(503);
});

it('refuse l’inscription sans invitation valide ; l’admin entre sans invitation et a l’IA', async () => {
  expect((await call('/api/auth/request', { email: 'a@example.com' })).status).toBe(403);
  expect((await call('/api/auth/request', { email: 'a@example.com', invite: 'AAAA-AAAA' })).status).toBe(403);
  expect((await login('boss@example.com')).body).toMatchObject({ ok: true, admin: true, ai: true });
  expect((await call('/api/me')).body).toMatchObject({ email: 'boss@example.com', admin: true });
});

it('invitation à usage unique : un seul inscrit, IA fermée par défaut', async () => {
  await login('boss@example.com');
  const { body } = await call('/api/admin/invites', { count: 1, maxUses: 1, note: 'test' });
  const [invite] = body.codes as string[];
  cookie = '';
  const first = await login('mum@example.com', invite.toLowerCase());
  expect(first.body).toMatchObject({ ok: true, ai: false, admin: false });
  cookie = '';
  expect((await call('/api/auth/request', { email: 'dad@example.com', invite })).status).toBe(403);
  // un utilisateur déjà inscrit se reconnecte sans invitation
  expect((await login('mum@example.com')).status).toBe(200);
});

it('mauvais code : refusé, puis bloqué après 5 essais ; limite de 3 demandes', async () => {
  const r = await call('/api/auth/request', { email: 'boss@example.com' });
  for (let i = 0; i < 5; i++) expect((await call('/api/auth/verify', { email: 'boss@example.com', code: '000000' })).status).toBe(400);
  expect((await call('/api/auth/verify', { email: 'boss@example.com', code: r.body.code })).status).toBe(400);
  await call('/api/auth/request', { email: 'boss@example.com' });
  await call('/api/auth/request', { email: 'boss@example.com' });
  expect((await call('/api/auth/request', { email: 'boss@example.com' })).status).toBe(429);
});

it('code expiré après 10 minutes', async () => {
  const r = await call('/api/auth/request', { email: 'boss@example.com' });
  now += 11 * 60_000;
  expect((await call('/api/auth/verify', { email: 'boss@example.com', code: r.body.code })).status).toBe(400);
});

it('l’admin ouvre l’IA par utilisateur ; l’IA transmet à Gemini avec la clé du serveur et plafonne par jour', async () => {
  await login('boss@example.com');
  const invite = ((await call('/api/admin/invites', { count: 1 })).body.codes as string[])[0];
  cookie = '';
  await login('kid@example.com', invite);
  const diag = { image: 'AAAA', mime: 'image/png', concepts: [{ id: 'a.b', name: 'Notion' }] };
  expect((await call('/api/ai/diagnose', diag)).status).toBe(403);
  expect((await call('/api/admin/overview')).status).toBe(403);

  cookie = '';
  await login('boss@example.com');
  const users = (await call('/api/admin/overview')).body.users as { id: number; email: string }[];
  const kid = users.find((u) => u.email === 'kid@example.com')!;
  await call('/api/admin/users/ai', { userId: kid.id, enabled: true });

  const fetchMock = vi.fn(async () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: '[]' }] } }] })));
  vi.stubGlobal('fetch', fetchMock);
  cookie = '';
  await login('kid@example.com');
  expect((await call('/api/ai/diagnose', diag)).body).toEqual({ text: '[]' });
  const sent = fetchMock.mock.calls[0] as unknown as [string, { headers: Record<string, string>; body: string }];
  expect(sent[1].headers['x-goog-api-key']).toBe('k');
  expect(sent[1].body).toContain('a.b : Notion');
  expect((await call('/api/ai/diagnose', diag)).status).toBe(200);
  expect((await call('/api/ai/diagnose', diag)).status).toBe(429);
  expect((await call('/api/ai/diagnose', { ...diag, mime: 'text/html' })).status).toBe(400);
  vi.unstubAllGlobals();
});

it('désactiver un compte coupe sa session ; déconnexion', async () => {
  await login('boss@example.com');
  const invite = ((await call('/api/admin/invites', {})).body.codes as string[])[0];
  cookie = '';
  await login('kid@example.com', invite);
  const kidCookie = cookie;
  cookie = '';
  await login('boss@example.com');
  const kid = ((await call('/api/admin/overview')).body.users as { id: number; email: string }[]).find((u) => u.email === 'kid@example.com')!;
  await call('/api/admin/users/disable', { userId: kid.id, disabled: true });
  cookie = kidCookie;
  expect((await call('/api/me')).status).toBe(401);
  cookie = '';
  await login('boss@example.com');
  await call('/api/logout', {});
  expect((await call('/api/me')).status).toBe(401);
});

it('sans e-mail configuré : le code d’invitation sert de clé, l’admin entre avec sa phrase secrète', async () => {
  env = { ...env, ADMIN_SECRET: 'phrase secrète' };
  expect((await call('/api/status')).body).toMatchObject({ gate: true, mail: false });
  const direct = (data: object) => call('/api/auth/direct', data);
  expect((await direct({ email: 'boss@example.com', secret: 'faux' })).status).toBe(403);
  expect((await direct({ email: 'boss@example.com', secret: 'phrase secrète' })).body).toMatchObject({ ok: true, admin: true, ai: true });
  const invite = ((await call('/api/admin/invites', { maxUses: 1 })).body.codes as string[])[0];
  cookie = '';
  expect((await direct({ email: 'mum@example.com', invite: 'AAAA-AAAA' })).status).toBe(403);
  expect((await direct({ email: 'mum@example.com', invite })).body).toMatchObject({ ok: true, ai: false });
  cookie = '';
  expect((await direct({ email: 'mum@example.com', invite })).status).toBe(200); // reconnexion avec la même clé
  cookie = '';
  expect((await direct({ email: 'mum@example.com', invite: 'BBBB-BBBB' })).status).toBe(403);
  // un invité ne peut pas devenir administrateur ni deviner : et le code e-mail reste utilisable plus tard
  env = { ...env, RESEND_API_KEY: 'r', MAIL_FROM: 'a@b.fr' };
  expect((await direct({ email: 'mum@example.com', invite })).status).toBe(400);
});

it('suppression du compte : confirmation par e-mail, données effacées, administrateur exclu', async () => {
  await login('boss@example.com');
  const invite = ((await call('/api/admin/invites', { maxUses: 1 })).body.codes as string[])[0];
  expect((await call('/api/account/delete', { email: 'boss@example.com' })).status).toBe(403);
  cookie = '';
  await login('mum@example.com', invite);
  expect((await call('/api/account/delete', { email: 'autre@example.com' })).status).toBe(400);
  expect((await call('/api/account/delete', { email: 'Mum@Example.com' })).status).toBe(200);
  expect((await call('/api/me')).status).toBe(401);
  const rows = await (env.DB as D1).prepare('SELECT COUNT(*) AS n FROM users WHERE email = ?').bind('mum@example.com').first<{ n: number }>();
  expect(rows?.n).toBe(0);
});

it('contact : validation, piège anti-robot, repli sans Resend, envoi et limite', async () => {
  const good = { email: 'a@b.fr', message: "Bonjour, je voudrais un code d'invitation.", topic: 'invite' };
  expect((await call('/api/contact', good)).status).toBe(503);
  expect((await call('/api/contact', good)).body.mailto).toBe(true);
  env.RESEND_API_KEY = 'r';
  env.MAIL_FROM = 'Couyaya <no@couyaya.com>';
  expect((await call('/api/contact', { ...good, email: 'nope' })).status).toBe(400);
  expect((await call('/api/contact', { ...good, message: 'court' })).status).toBe(400);
  const fetchMock = vi.fn(async () => new Response('{}', { status: 200 }));
  vi.stubGlobal('fetch', fetchMock);
  const bot = await call('/api/contact', { ...good, website: 'http://spam' });
  expect(bot.body.ok).toBe(true);
  expect(fetchMock).not.toHaveBeenCalled();
  expect((await call('/api/contact', good)).body.ok).toBe(true);
  const sent = JSON.parse((fetchMock.mock.calls[0] as unknown as [string, { body: string }])[1].body);
  expect(sent.to).toEqual(['contact@couyaya.com']);
  expect(sent.reply_to).toBe('a@b.fr');
  expect(sent.subject).toContain("code d'invitation");
  let last = 200;
  for (let i = 0; i < 6; i++) last = (await call('/api/contact', good)).status;
  expect(last).toBe(429);
  vi.unstubAllGlobals();
});

/** Crée une invitation en tant qu'admin puis se déconnecte. */
async function adminInvite() {
  cookie = '';
  await login('boss@example.com');
  const code = (await call('/api/admin/invites', { count: 1, maxUses: 1, note: 't' })).body.codes[0] as string;
  cookie = '';
  return code;
}

it('avis : anonyme ou connecté, validation, visible seulement par l\'admin', async () => {
  expect((await call('/api/feedback', { rating: 9, message: 'x' })).status).toBe(400);
  expect((await call('/api/feedback', { rating: 4 })).status).toBe(400);
  expect((await call('/api/feedback', { rating: 4, message: 'bien', image: 'data:text/html;base64,AAA' })).status).toBe(400);
  expect((await call('/api/feedback', { rating: 4, message: 'Très bien', image: 'data:image/jpeg;base64,AAAA' })).body.ok).toBe(true);
  expect((await call('/api/feedback', { rating: 1, message: 'robot', website: 'x' })).body.ok).toBe(true);
  expect((await call('/api/admin/feedback')).status).toBe(401);
  await login('parent@example.com', await adminInvite());
  expect((await call('/api/admin/feedback')).status).toBe(403);
  cookie = '';
  await login('boss@example.com');
  const list = await call('/api/admin/feedback');
  expect(list.body.feedback).toHaveLength(1);
  expect(list.body.feedback[0].rating).toBe(4);
});

it('sauvegarde en ligne : un blob chiffré par compte, restauration, suppression avec le compte', async () => {
  expect((await call('/api/backup')).status).toBe(401);
  await login('parent@example.com', await adminInvite());
  expect((await call('/api/backup')).status).toBe(404);
  expect((await call('/api/backup', { data: 'clair' }, 'PUT')).status).toBe(400);
  expect((await call('/api/backup', { data: 'cyb1.abc' }, 'PUT')).body.ok).toBe(true);
  expect((await call('/api/backup')).body.data).toBe('cyb1.abc');
  expect((await call('/api/account/delete', { email: 'parent@example.com' })).body.ok).toBe(true);
  cookie = '';
  await login('boss@example.com');
  expect((await call('/api/backup')).status).toBe(404);
});

it('rapport hebdomadaire : désactivé par défaut, cron protégé, envoi une fois, désabonnement', async () => {
  await login('parent@example.com', await adminInvite());
  expect((await call('/api/report')).body.weekly).toBe(false);
  const summary = { week: '2026-12-14', children: [{ name: 'Léa', questions: 20, correct: 15, days: 3, strong: ['Fractions'], weak: ['Conjugaison'], stars: 9 }] };
  expect((await call('/api/report', { weekly: true, summary }, 'PUT')).body.weekly).toBe(true);
  const cron = (secret?: string) => handle(new Request('https://x.test/api/cron/weekly', { method: 'POST', headers: secret ? { 'x-cron-secret': secret } : {} }), env, now);
  env.CRON_SECRET = 's3cret';
  expect((await cron()).status).toBe(403);
  expect((await (await cron('s3cret')).json()).skipped).toMatch(/mail/);
  env.RESEND_API_KEY = 'r';
  env.MAIL_FROM = 'Couyaya <no@couyaya.com>';
  const fetchMock = vi.fn(async () => new Response('{}', { status: 200 }));
  vi.stubGlobal('fetch', fetchMock);
  expect((await (await cron('s3cret')).json()).sent).toBe(1);
  const mail = JSON.parse((fetchMock.mock.calls[0] as unknown as [string, { body: string }])[1].body);
  expect(mail.to).toEqual(['parent@example.com']);
  expect(mail.text).toContain('Léa');
  const link = mail.text.match(/https:\/\/x\.test\/api\/report\/unsubscribe\?t=\w+/)[0];
  expect((await (await cron('s3cret')).json()).sent).toBe(0);
  expect((await handle(new Request(link), env, now)).status).toBe(200);
  expect((await call('/api/report')).body.weekly).toBe(false);
  vi.unstubAllGlobals();
});

it('sécurité : limite par IP sur la connexion, origine étrangère refusée, corps trop gros refusé', async () => {
  const send = (headers: Record<string, string>, payload: string) =>
    handle(new Request('https://x.test/api/auth/request', { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: payload }), env, now);
  expect((await send({ origin: 'https://evil.test' }, '{}')).status).toBe(403);
  expect((await send({ origin: 'https://x.test' }, 'x'.repeat(2_800_000))).status).toBe(400);
  let last = 0;
  for (let i = 0; i < 31; i++) last = (await send({ 'cf-connecting-ip': '1.2.3.4' }, '{"email":"a@b.co"}')).status;
  expect(last).toBe(429);
  expect((await send({ 'cf-connecting-ip': '5.6.7.8' }, '{"email":"a@b.co"}')).status).not.toBe(429);
});

it('IA : plafond global quotidien', async () => {
  env = { ...env, AI_GLOBAL_DAILY_LIMIT: '1', AI_DAILY_LIMIT: '5' };
  await login('boss@example.com');
  await call('/api/admin/users/ai', { email: 'boss@example.com', enabled: true });
  const day = Math.floor(now / 86_400_000);
  const dayKeyValue = new Date(now).toISOString().slice(0, 10);
  await env.DB!.prepare('INSERT INTO ai_usage (user_id, day, count) VALUES (999, ?, 1)').bind(dayKeyValue).run();
  void day;
  const r = await call('/api/ai/diagnose', { image: 'aaaa', mime: 'image/png', concepts: [{ id: 'a', name: 'b' }] });
  expect(r.status).toBe(429);
});

it('jetons : usage enregistré, quota refusé une fois épuisé, forfait modifiable par l’admin', async () => {
  await login('boss@example.com');
  await env.DB!.prepare("INSERT INTO users (email, created_at, ai_enabled) VALUES ('mom@example.com', 1, 1)").run();
  const fetchMock = vi.fn(async () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: '{}' }] } }], usageMetadata: { promptTokenCount: 1000, candidatesTokenCount: 300, thoughtsTokenCount: 50 } }), { status: 200 }));
  vi.stubGlobal('fetch', fetchMock);
  const req = { image: 'aaaa', mime: 'image/png', concepts: [{ id: 'a', name: 'b' }] };
  expect((await call('/api/me')).body.quota.limit).toBeGreaterThanOrEqual(5_000_000);
  expect((await call('/api/ai/diagnose', req)).status).toBe(200);
  expect((await call('/api/me')).body.quota.used).toBe(1350);
  const sent = JSON.parse((fetchMock.mock.calls[0] as unknown as [string, { body: string }])[1].body);
  expect(sent.generationConfig.maxOutputTokens).toBe(2048);
  await env.DB!.prepare("UPDATE ai_tokens SET input = 6000000").run();
  expect((await call('/api/ai/diagnose', req)).status).toBe(429);
  const overview = await call('/api/admin/overview');
  const mom = (overview.body.users as { id: number; email: string; plan: string }[]).find((u) => u.email === 'mom@example.com')!;
  expect(mom.plan).toBe('beta');
  expect((await call('/api/admin/users/plan', { userId: mom.id, plan: 'nope' })).status).toBe(400);
  expect((await call('/api/admin/users/plan', { userId: mom.id, plan: 'free', extra: 1000 })).status).toBe(200);
  const after = (await call('/api/admin/overview')).body.users.find((u: { email: string }) => u.email === 'mom@example.com');
  expect([after.plan, after.extra_tokens]).toEqual(['free', 1000]);
  vi.unstubAllGlobals();
});

it('forfaits : création, modification, désactivation et attribution', async () => {
  await login('boss@example.com');
  await env.DB!.prepare("INSERT INTO users (email, created_at, ai_enabled) VALUES ('mom@example.com', 1, 1)").run();
  const bad = await call('/api/admin/plans', { id: 'Bad Id!', name: 'x' });
  expect(bad.status).toBe(400);
  expect((await call('/api/admin/plans', { id: 'famille', name: 'Famille', monthlyTokens: 400000, priceNote: '4,99 €/mois', public: true, stripePriceId: 'price_x' })).status).toBe(200);
  const plans = () => call('/api/admin/overview').then((r) => r.body.plans as { id: string; monthly_tokens: number; active: number; public: number; price_note: string }[]);
  expect((await plans()).find((p) => p.id === 'famille')).toMatchObject({ monthly_tokens: 400000, active: 1, public: 1, price_note: '4,99 €/mois' });
  const mom = (await call('/api/admin/overview')).body.users.find((u: { email: string }) => u.email === 'mom@example.com');
  expect((await call('/api/admin/users/plan', { userId: mom.id, plan: 'famille', extra: 0 })).status).toBe(200);
  expect((await call('/api/admin/plans', { id: 'famille', name: 'Famille', monthlyTokens: 500000, active: false })).status).toBe(200);
  expect((await plans()).find((p) => p.id === 'famille')).toMatchObject({ monthly_tokens: 500000, active: 0 });
  expect((await call('/api/admin/plans', { id: 'beta', name: 'Bêta', active: false })).status).toBe(400);
  expect((await call('/api/admin/users/plan', { userId: mom.id, plan: 'premium', extra: 0 })).status).toBe(200);
  expect((await call('/api/admin/users/plan', { userId: mom.id, plan: 'famille', extra: 0 })).status).toBe(400);
});

it('avantages : forfaits prédéfinis, sauvegarde/rapport refusés au forfait Gratuit, tout pour l’admin', async () => {
  const boss = await login('boss@example.com');
  void boss;
  const me = (await call('/api/me')).body;
  expect(me.features).toMatchObject({ max_children: 99, cloud_backup: true, export_pdf: true });
  await env.DB!.prepare("INSERT INTO users (email, created_at, ai_enabled, plan) VALUES ('mom@example.com', 1, 1, 'free')").run();
  const plans = (await call('/api/admin/overview')).body.plans as { id: string; features: string }[];
  expect(plans.map((p) => p.id)).toEqual(expect.arrayContaining(['free', 'beta', 'premium', 'famille', 'ultimate']));
  expect(JSON.parse(plans.find((p) => p.id === 'famille')!.features)).toMatchObject({ max_children: 4, ai_explain: 1, export_pdf: 0 });
  // compte existant (forfait bêta) : garde sauvegarde et rapport
  await env.DB!.prepare("UPDATE users SET plan = 'beta' WHERE email = 'mom@example.com'").run();
  await env.DB!.prepare("UPDATE users SET plan = 'free' WHERE email = 'mom@example.com'").run();
  await call('/api/logout', {});
  const r = await call('/api/auth/request', { email: 'mom@example.com' });
  const v = await call('/api/auth/verify', { email: 'mom@example.com', code: r.body.code });
  expect(v.status).toBe(200);
  expect((await call('/api/me')).body.features).toMatchObject({ max_children: 1, cloud_backup: false });
  expect((await call('/api/backup', { data: 'cyb1.abc' }, 'PUT')).status).toBe(403);
  expect((await call('/api/report', { weekly: true }, 'PUT')).status).toBe(403);
  await env.DB!.prepare("UPDATE users SET plan = 'premium' WHERE email = 'mom@example.com'").run();
  expect((await call('/api/backup', { data: 'cyb1.abc' }, 'PUT')).status).toBe(200);
  expect((await call('/api/report', { weekly: true }, 'PUT')).status).toBe(200);
});

it('alertes de quota : e-mail à 80 % puis 100 %, une fois par seuil, désactivable', async () => {
  env = { ...env, RESEND_API_KEY: 'r', MAIL_FROM: 'a@b.co', AI_DAILY_LIMIT: '50' };
  await env.DB!.prepare("INSERT INTO users (email, created_at, ai_enabled, plan, extra_tokens) VALUES ('mom@example.com', 1, 1, 'free', 1000)").run();
  const mails: { to: string[]; subject: string }[] = [];
  let used = 0;
  vi.stubGlobal('fetch', vi.fn(async (url: string, init: { body: string }) => {
    if (String(url).includes('resend')) {
      mails.push(JSON.parse(init.body));
      return new Response('{}', { status: 200 });
    }
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: '{}' }] } }], usageMetadata: { promptTokenCount: used, candidatesTokenCount: 0 } }), { status: 200 });
  }) as never);
  const r = await call('/api/auth/request', { email: 'mom@example.com' });
  expect(r.status).toBe(200);
  await call('/api/auth/verify', { email: 'mom@example.com', code: r.body.code });
  const req = { image: 'aaaa', mime: 'image/png', concepts: [{ id: 'a', name: 'b' }] };
  used = 300;
  await call('/api/ai/diagnose', req);
  expect(mails).toHaveLength(0);
  used = 550;
  await call('/api/ai/diagnose', req);
  expect(mails.map((m) => m.subject)).toEqual(['Couyaya : 80 % du quota IA utilisé']);
  used = 10;
  await call('/api/ai/diagnose', req);
  expect(mails).toHaveLength(1);
  used = 200;
  await call('/api/ai/diagnose', req);
  expect(mails.map((m) => m.subject)[1]).toBe('Couyaya : quota IA épuisé');
  const me = (await call('/api/me')).body.quota;
  expect(me).toMatchObject({ used: 1060, limit: 1000, percent: 100, remainingCalls: 0, mail: true });
  expect(new Date(me.resetAt).getUTCDate()).toBe(1);
  expect((await call('/api/me/prefs', { quotaMail: false }, 'PUT')).status).toBe(200);
  expect((await call('/api/me')).body.quota.mail).toBe(false);
  vi.unstubAllGlobals();
});

it('codes d’invitation : 4-4 ou 5-5, avec ou sans tiret, minuscules ou espaces', async () => {
  await login('boss@example.com');
  await env.DB!.prepare("INSERT INTO invites (code, note, max_uses, uses, created_at) VALUES ('XY37B-FWK5Z', '', 3, 0, 1)").run();
  cookie = '';
  for (const form of ['XY37B-FWK5Z', 'xy37bfwk5z', ' xy37b fwk5z ']) {
    const r = await call('/api/auth/request', { email: `u${form.length}@example.com`, invite: form });
    expect(r.status, form).toBe(200);
  }
});

it("liste d'attente code : e-mail valide + consentement, doublons ignorés, piège anti-robot", async () => {
  expect((await call('/api/waitlist', { email: 'nope', consent: true })).status).toBe(400);
  expect((await call('/api/waitlist', { email: 'a@b.fr' })).status).toBe(400);
  expect((await call('/api/waitlist', { email: 'a@b.fr', consent: true, website: 'x' })).body.ok).toBe(true);
  expect((await call('/api/waitlist', { email: 'A@b.fr', consent: true, lang: 'zh' })).body.ok).toBe(true);
  expect((await call('/api/waitlist', { email: 'a@b.fr', consent: true })).body.ok).toBe(true);
  const rows = await (env.DB as D1).prepare('SELECT COUNT(*) AS n FROM code_waitlist').first<{ n: number }>();
  expect(rows?.n).toBe(1);
});

it('invitation par e-mail : aperçu, envoi une seule fois, langue, réservé à l\'admin', async () => {
  env = { ...env, RESEND_API_KEY: 'rk', MAIL_FROM: 'Couyaya <no@x.test>' };
  const sent: { to: string[]; subject: string; text: string }[] = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (_u: unknown, init: { body: string }) => (sent.push(JSON.parse(init.body)), new Response('{}', { status: 200 }))) as typeof fetch;
  try {
    const code = await adminInvite();
    expect((await call('/api/admin/invites/send', { code, to: 'a@example.com' })).status).toBe(401);
    await login('boss@example.com');
    const preview = await call('/api/admin/invites/send', { code, to: 'a@example.com', lang: 'zh', preview: true });
    expect(preview.body).toMatchObject({ canSend: true, to: 'a@example.com' });
    expect(preview.body.text).toContain(code);
    expect(sent).toHaveLength(0);
    expect((await call('/api/admin/invites/send', { code, to: 'pas-un-mail' })).status).toBe(400);
    expect((await call('/api/admin/invites/send', { code, to: 'a@example.com', lang: 'en' })).body).toMatchObject({ ok: true, marked: true });
    expect(sent[0].subject).toBe('Your Couyaya invitation code');
    expect((await call('/api/admin/invites/send', { code, to: 'b@example.com' })).status).toBe(409);
    expect((await call('/api/admin/invites/send', { code, to: 'b@example.com', force: true })).body.ok).toBe(true);
    const row = (await call('/api/admin/overview')).body.invites.find((i: { code: string }) => i.code === code);
    expect(row).toMatchObject({ sent_to: 'b@example.com' });
  } finally {
    globalThis.fetch = realFetch;
  }
});

it('produits : un code ouvre Learn, Code ou les deux ; l\'admin ajoute ou retire un produit ; un second code ajoute un produit', async () => {
  cookie = '';
  await login('boss@example.com');
  const make = async (products: string[]) => (await call('/api/admin/invites', { count: 1, maxUses: 1, note: '', products })).body.codes[0] as string;
  const codeOnly = await make(['code']);
  const learnOnly = await make(['learn']);
  const both = await make([]);
  const list = (await call('/api/admin/overview')).body;
  expect(list.invites.find((i: any) => i.code === codeOnly).products).toBe('code');
  expect(list.invites.find((i: any) => i.code === both).products).toBe('learn,code');
  cookie = '';
  expect((await login('p@example.com', codeOnly)).body.products).toEqual(['code']);
  expect((await call('/api/me')).body.products).toEqual(['code']);
  // un second code ajoute l'autre produit, une utilisation seulement
  cookie = '';
  expect((await login('p@example.com', learnOnly)).body.products).toEqual(['learn', 'code']);
  cookie = '';
  expect((await login('q@example.com', learnOnly)).status).toBe(403);
  // les deux : tout ; l'admin retire puis rend un produit avec une durée
  expect((await login('both@example.com', both)).body.products).toEqual(['learn', 'code']);
  cookie = '';
  await login('boss@example.com');
  const user = (await call('/api/admin/overview')).body.users.find((u: any) => u.email === 'both@example.com');
  expect((await call('/api/admin/users/access', { userId: user.id, product: 'code', enabled: false })).status).toBe(200);
  expect((await call('/api/admin/users/access', { userId: user.id, product: 'learn', enabled: true, days: 30 })).status).toBe(200);
  const after = (await call('/api/admin/overview')).body.users.find((u: any) => u.email === 'both@example.com');
  expect(after.access.map((a: any) => a.product)).toEqual(['learn']);
  expect(after.access[0].expires_at).toBe(now + 30 * 86_400_000);
  // à l'échéance l'accès s'arrête (futur abonnement)
  now += 31 * 86_400_000;
  cookie = '';
  await login('boss@example.com');
  const gone = (await call('/api/admin/overview')).body.users.find((u: any) => u.email === 'both@example.com');
  expect(gone.access).toEqual([]);
  now -= 31 * 86_400_000;
  // l'admin garde toujours les deux
  expect((await call('/api/me')).body.products).toEqual(['learn', 'code']);
});

it('produits : sans la migration 0009 tout reste ouvert (comme avant)', async () => {
  env = { ...env, DB: fakeD1(false) };
  cookie = '';
  await login('boss@example.com');
  const code = (await call('/api/admin/invites', { count: 1, maxUses: 1, note: '' })).body.codes[0] as string;
  expect((await call('/api/admin/invites', { count: 1, maxUses: 1, note: '', products: ['code'] })).status).toBe(503);
  cookie = '';
  expect((await login('z@example.com', code)).body.products).toEqual(['learn', 'code']);
});

it('synchronisation : une ligne par compte, conflit 409, limite de fréquence, ralentissement et pause selon le quota', async () => {
  expect((await call('/api/sync')).status).toBe(401);
  await login('boss@example.com');
  expect((await call('/api/sync')).status).toBe(404);
  expect((await call('/api/sync', { data: 'clair', baseRev: 0 }, 'PUT')).status).toBe(400);
  const put = await call('/api/sync', { data: 'cys1.abc', baseRev: 0 }, 'PUT');
  expect(put.body).toMatchObject({ ok: true, rev: 1, mode: 'ok' });
  expect((await call('/api/sync')).body).toMatchObject({ rev: 1, data: 'cys1.abc' });
  expect((await call('/api/sync?rev=1')).body).toMatchObject({ rev: 1, same: true });
  // trop rapproché
  expect((await call('/api/sync', { data: 'cys1.def', baseRev: 1 }, 'PUT')).status).toBe(429);
  now += 5 * 60_000;
  // base périmée : l'autre appareil a écrit entre-temps
  expect((await call('/api/sync', { data: 'cys1.def', baseRev: 0 }, 'PUT')).status).toBe(409);
  expect((await call('/api/sync', { data: 'cys1.def', baseRev: 1 }, 'PUT')).body.rev).toBe(2);
  // compteur : 2 lignes par envoi
  const stats = (await call('/api/admin/overview')).body.sync;
  expect(stats).toMatchObject({ today: 4, families: 1, mode: 'ok' });
  // quota : 70 % → ralenti (intervalle 30 min), 90 % → pause
  env.SYNC_DAILY_ROWS = '1000';
  const day = Math.floor(now / 86_400_000);
  await env.DB!.prepare('UPDATE sync_usage SET rows = 750 WHERE day = ?').bind(day).run();
  now += 5 * 60_000;
  expect((await call('/api/sync')).body).toMatchObject({ mode: 'slow', minMin: 60 });
  expect((await call('/api/sync', { data: 'cys1.ghi', baseRev: 2 }, 'PUT')).status).toBe(429);
  await env.DB!.prepare('UPDATE sync_usage SET rows = 950 WHERE day = ?').bind(day).run();
  now += 40 * 60_000;
  const paused = await call('/api/sync', { data: 'cys1.ghi', baseRev: 2 }, 'PUT');
  expect(paused.status).toBe(503);
  expect(paused.body).toMatchObject({ paused: true, mode: 'paused' });
  expect((await call('/api/sync')).status).toBe(200); // lecture toujours permise
  expect((await call('/api/sync', undefined, 'DELETE')).body.ok).toBe(true);
  expect((await call('/api/sync')).status).toBe(404);
});

it('demandes de code : stockées depuis /contact, approuvées ou refusées depuis /admin', async () => {
  now += 10 * 3_600_000; // la limite par IP du test précédent est en mémoire
  env.RESEND_API_KEY = 'r';
  env.MAIL_FROM = 'Couyaya <no@couyaya.com>';
  const sent: { from: string; to: string[]; text: string; subject: string }[] = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (_u: unknown, init: { body: string }) => (sent.push(JSON.parse(init.body)), new Response('{}', { status: 200 }))) as typeof fetch;
  try {
    const ask = (email: string, topic = 'invite') => call('/api/contact', { email, name: 'Léa', message: "Bonjour, je voudrais un code d'invitation.", topic });
    expect((await ask('a@b.fr')).body.ok).toBe(true);
    await ask('a@b.fr'); // doublon : pas de seconde ligne
    await ask('c@d.fr', 'invite-code');
    await call('/api/contact', { email: 'e@f.fr', message: 'Une simple question pour vous.', topic: 'question' });
    cookie = '';
    expect((await call('/api/admin/requests')).status).toBe(401);
    await login('boss@example.com');
    const list = (await call('/api/admin/requests')).body.requests as { id: number; email: string; product: string; status: string }[];
    expect(list.map((r) => `${r.email}:${r.product}`).sort()).toEqual(['a@b.fr:learn', 'c@d.fr:code']);
    const learn = list.find((r) => r.email === 'a@b.fr')!;
    const code = list.find((r) => r.email === 'c@d.fr')!;
    sent.length = 0;
    const ok = await call('/api/admin/requests/approve', { id: learn.id, products: ['learn', 'code'], lang: 'en' });
    expect(ok.body.ok).toBe(true);
    expect(sent[0]).toMatchObject({ from: 'Couyaya <contact@couyaya.com>', to: ['a@b.fr'] });
    expect(sent[0].text).toContain(ok.body.code);
    expect((await call('/api/admin/requests/approve', { id: learn.id })).status).toBe(409);
    const inv = (await call('/api/admin/overview')).body.invites.find((i: { code: string }) => i.code === ok.body.code);
    expect(inv).toMatchObject({ sent_to: 'a@b.fr', products: 'learn,code' });
    sent.length = 0;
    expect((await call('/api/admin/requests/reject', { id: code.id, mail: true, lang: 'fr' })).body.ok).toBe(true);
    expect(sent[0].to).toEqual(['c@d.fr']);
    const after = (await call('/api/admin/requests')).body.requests as { status: string }[];
    expect(after.map((r) => r.status).sort()).toEqual(['rejected', 'sent']);
    expect((await call('/api/admin/overview')).body.users.every((u: Record<string, unknown>) => 'invite_code' in u)).toBe(true);
  } finally {
    globalThis.fetch = realFetch;
  }
});
