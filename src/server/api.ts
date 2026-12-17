/** API des comptes Couyaya (Cloudflare Pages Functions + D1). Les progrès des enfants ne passent jamais ici : seuls
 *  l'e-mail du parent, les invitations, les sessions et l'usage de l'IA sont stockés. */
import { buildPrompt } from '../lib/ai/prompt';
import { renderEmail, type EmailOptions } from './emailLayout';
import { CONTACT, declineMail, inviteMail, normLang } from './inviteMail';

const inviteCta = (products: string[], lang: 'fr' | 'en' | 'zh'): EmailOptions['cta'] => {
  const codeOnly = products.length === 1 && products[0] === 'code';
  const label = { fr: 'Ouvrir Couyaya', en: 'Open Couyaya', zh: '打开 Couyaya' }[lang];
  return { label, url: codeOnly ? 'https://learn.couyaya.com/code' : 'https://learn.couyaya.com' };
};

/** Expéditeur des courriels d'invitation envoyés depuis /admin (domaine déjà vérifié dans Resend). */
const INVITE_SENDER = `Couyaya <${CONTACT}>`;

export interface D1Statement {
  bind(...values: unknown[]): D1Statement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  run(): Promise<{ meta: { changes: number } }>;
}
export interface D1 {
  prepare(sql: string): D1Statement;
}
export interface Env {
  DB?: D1;
  /** « on » : l'application exige un compte (sinon elle reste ouverte, les comptes ne servent qu'à l'IA). */
  GATE?: string;
  RESEND_API_KEY?: string;
  MAIL_FROM?: string;
  /** E-mails administrateurs, séparés par des virgules : peuvent se connecter sans invitation et ont l'IA. */
  ADMIN_EMAILS?: string;
  /** Phrase secrète de l'administrateur : permet d'entrer sans e-mail (tant que Resend n'est pas configuré, ou en secours). */
  ADMIN_SECRET?: string;
  /** Secret de la tâche planifiée (GitHub Actions) qui déclenche l'envoi des rapports hebdomadaires. */
  CRON_SECRET?: string;
  /** Cloudflare Access (facultatif) : domaine d'équipe (xxx.cloudflareaccess.com) et AUD de l'application qui protège /admin. Les deux ensemble activent la connexion admin par Access. */
  ACCESS_TEAM_DOMAIN?: string;
  ACCESS_AUD?: string;
  /** Cloudflare Turnstile (facultatif) : clé publique de site et clé secrète. Les deux ensemble activent le contrôle anti-robots sur la demande de code et le formulaire de contact. */
  TURNSTILE_SITEKEY?: string;
  TURNSTILE_SECRET?: string;
  /** Destinataire du formulaire de contact (par défaut contact@couyaya.com). */
  CONTACT_TO?: string;
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
  AI_DAILY_LIMIT?: string;
  /** Lignes D1 écrites par jour que la synchronisation a le droit d'utiliser (défaut 60 000 sur les 100 000 du quota gratuit du compte). */
  SYNC_DAILY_ROWS?: string;
  AI_GLOBAL_DAILY_LIMIT?: string;
  /** Test uniquement : renvoie le code dans la réponse au lieu de l'envoyer. Jamais en production. */
  ECHO_CODES?: string;
}

const DAY = 86_400_000;
const MAX_BODY = 2_700_000;
const CODE_TTL = 10 * 60_000;
const SESSION_TTL = 30 * DAY;
const COOKIE = 'cy_session';
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

const json = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers } });
const fail = (status: number, error: string, extra: Record<string, unknown> = {}) => json({ ...extra, error }, status);

export async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}
const randomFrom = (alphabet: string, n: number) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => alphabet[b % alphabet.length]).join('');
export const newInviteCode = () => `${randomFrom(ALPHABET, 4)}-${randomFrom(ALPHABET, 4)}`;
const normInvite = (code: unknown) => String(code ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^(.{4})(.{4})$/, '$1-$2').replace(/^(.{5})(.{5})$/, '$1-$2');
const normEmail = (email: unknown) => String(email ?? '').trim().toLowerCase();
const validEmail = (email: string) => email.length <= 120 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
/** Envoi Resend : corps HTML au gabarit Couyaya + texte brut en alternative. Renvoie true si Resend accepte le message. */
async function sendMail(env: Env, m: { from?: string; to: string[]; subject: string; text: string; reply_to?: string; headers?: Record<string, string> } & EmailOptions): Promise<boolean> {
  const { highlight, cta, from, ...rest } = m;
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({ ...rest, from: from ?? env.MAIL_FROM, html: renderEmail(m.text, { highlight, cta }) })
  });
  return response.ok;
}
const mailReady = (env: Env) => !!env.RESEND_API_KEY && !!env.MAIL_FROM;
const admins = (env: Env) => (env.ADMIN_EMAILS ?? '').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean);
const dayKey = (at: number) => new Date(at).toISOString().slice(0, 10);

function cookieOf(request: Request, name: string) {
  const header = request.headers.get('cookie') ?? '';
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return v.join('=');
  }
  return '';
}

interface User {
  id: number;
  email: string;
  ai_enabled: number;
  disabled: number;
}

async function sessionUser(db: D1, request: Request, now: number): Promise<User | null> {
  const token = cookieOf(request, COOKIE);
  if (!token) return null;
  const user = await db
    .prepare('SELECT u.id, u.email, u.ai_enabled, u.disabled FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?')
    .bind(await sha256(token), now)
    .first<User>();
  return user && !user.disabled ? user : null;
}

async function sendCode(env: Env, email: string, code: string): Promise<boolean> {
  if (!env.RESEND_API_KEY || !env.MAIL_FROM) return false;
  return sendMail(env, { to: [email], subject: `Votre code Couyaya : ${code}`, text: `Votre code de connexion Couyaya est ${code}. Il est valable 10 minutes.\n\nSi vous n'êtes pas à l'origine de cette demande, ignorez ce message.`, highlight: code });
}

/** Limite de débit partagée (D1). Renvoie true si la limite est dépassée. Sans la table (migration 0003), ne bloque pas. */
async function hit(db: D1, key: string, max: number, windowMs: number, now: number): Promise<boolean> {
  try {
    const row = await db.prepare('SELECT COUNT(*) AS n FROM rate_limits WHERE key = ? AND at > ?').bind(key, now - windowMs).first<{ n: number }>();
    if ((row?.n ?? 0) >= max) return true;
    await db.prepare('INSERT INTO rate_limits (key, at) VALUES (?, ?)').bind(key, now).run();
    if (Math.random() < 0.02) await db.prepare('DELETE FROM rate_limits WHERE at < ?').bind(now - DAY).run();
    return false;
  } catch {
    return false;
  }
}

function originHost(origin: string) {
  try {
    return new URL(origin).host;
  } catch {
    return '';
  }
}

function ipOf(request: Request) {
  return request.headers.get('cf-connecting-ip') ?? 'inconnu';
}

async function body(request: Request): Promise<Record<string, unknown> | null> {
  if (!(request.headers.get('content-type') ?? '').includes('application/json')) return null;
  try {
    const text = await request.text();
    if (text.length > MAX_BODY) return null;
    const data = JSON.parse(text);
    return data && typeof data === 'object' ? (data as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

async function inviteOk(db: D1, code: string, now: number) {
  const row = await db.prepare('SELECT uses, max_uses, expires_at FROM invites WHERE code = ?').bind(code).first<{ uses: number; max_uses: number; expires_at: number | null }>();
  return !!row && row.uses < row.max_uses && (!row.expires_at || row.expires_at > now);
}

export const PRODUCTS = ['learn', 'code'] as const;
const cleanProducts = (raw: unknown): string[] => {
  const list = (Array.isArray(raw) ? raw : String(raw ?? '').split(',')).map((p) => String(p).trim()).filter((p) => (PRODUCTS as readonly string[]).includes(p));
  return PRODUCTS.filter((p) => list.includes(p));
};

/** Produits ouverts par un code d'invitation (sans la migration 0009 : les deux). */
async function inviteProducts(db: D1, code: string): Promise<string[]> {
  try {
    const row = await db.prepare('SELECT products FROM invites WHERE code = ?').bind(code).first<{ products: string }>();
    const list = cleanProducts(row?.products);
    return list.length ? list : [...PRODUCTS];
  } catch {
    return [...PRODUCTS];
  }
}

/** Accorde l'accès à des produits. expiresAt = null : sans échéance ; un abonnement y mettra la fin de la période payée. Ne raccourcit jamais un accès existant. */
async function grantProducts(db: D1, userId: number, products: string[], source: string, now: number, expiresAt: number | null = null) {
  try {
    for (const product of products) {
      await db
        .prepare('INSERT INTO product_access (user_id, product, source, expires_at, created_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(user_id, product) DO UPDATE SET expires_at = CASE WHEN product_access.expires_at IS NULL OR excluded.expires_at IS NULL THEN NULL ELSE MAX(product_access.expires_at, excluded.expires_at) END')
        .bind(userId, product, source, expiresAt, now)
        .run();
    }
  } catch {
    /* migration 0009 absente */
  }
}

/** Produits actifs du compte ; null si la migration 0009 n'est pas appliquée (tout est alors ouvert, comme avant). */
async function activeProducts(db: D1, userId: number, now: number): Promise<string[] | null> {
  try {
    const rows = await db.prepare('SELECT product FROM product_access WHERE user_id = ? AND (expires_at IS NULL OR expires_at > ?)').bind(userId, now).all<{ product: string }>();
    return cleanProducts(rows.results.map((r) => r.product));
  } catch {
    return null;
  }
}

async function userProducts(db: D1, env: Env, user: User, now: number): Promise<string[]> {
  if (admins(env).includes(user.email)) return [...PRODUCTS];
  return (await activeProducts(db, user.id, now)) ?? [...PRODUCTS];
}

/** Un compte existant ajoute un produit avec un nouveau code d'invitation (consomme une utilisation seulement si cela ouvre quelque chose de nouveau). */
async function redeemExtra(db: D1, user: User, invite: string, now: number): Promise<boolean> {
  if (!invite) return false;
  const have = await activeProducts(db, user.id, now);
  if (!have) return false;
  const need = (await inviteProducts(db, invite)).filter((p) => !have.includes(p));
  if (!need.length || !(await inviteOk(db, invite, now))) return false;
  const used = await db.prepare('UPDATE invites SET uses = uses + 1 WHERE code = ? AND uses < max_uses AND (expires_at IS NULL OR expires_at > ?)').bind(invite, now).run();
  if (!used.meta.changes) return false;
  await grantProducts(db, user.id, need, 'invite', now);
  return true;
}

async function requestCode(db: D1, env: Env, data: Record<string, unknown>, now: number) {
  const email = normEmail(data.email);
  if (!validEmail(email)) return fail(400, 'E-mail invalide');
  const known = await db.prepare('SELECT id, disabled FROM users WHERE email = ?').bind(email).first<{ id: number; disabled: number }>();
  if (known?.disabled) return fail(403, 'Compte désactivé');
  if (!known && !admins(env).includes(email) && !(await inviteOk(db, normInvite(data.invite), now))) return fail(403, "Code d'invitation invalide ou épuisé");
  const recent = await db.prepare('SELECT COUNT(*) AS n FROM login_codes WHERE email = ? AND created_at > ?').bind(email, now - CODE_TTL).first<{ n: number }>();
  if ((recent?.n ?? 0) >= 3) return fail(429, 'Trop de demandes : réessayez dans quelques minutes');
  const code = randomFrom('0123456789', 6);
  if (Math.random() < 0.1) {
    await db.prepare('DELETE FROM login_codes WHERE expires_at < ?').bind(now).run();
    await db.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(now).run();
  }
  await db.prepare('INSERT INTO login_codes (email, code_hash, expires_at, attempts, created_at) VALUES (?, ?, ?, 0, ?)').bind(email, await sha256(`${email}:${code}`), now + CODE_TTL, now).run();
  if (env.ECHO_CODES === '1') return json({ ok: true, code });
  if (!(await sendCode(env, email, code))) return fail(502, "Envoi de l'e-mail impossible");
  return json({ ok: true });
}

async function verifyCode(db: D1, env: Env, data: Record<string, unknown>, now: number) {
  const email = normEmail(data.email);
  const code = String(data.code ?? '').replace(/\D/g, '');
  if (!validEmail(email) || code.length !== 6) return fail(400, 'Code invalide');
  const row = await db
    .prepare("SELECT id, code_hash, attempts FROM login_codes WHERE email = ? AND code_hash != 'direct' AND expires_at > ? ORDER BY created_at DESC, id DESC LIMIT 1")
    .bind(email, now)
    .first<{ id: number; code_hash: string; attempts: number }>();
  if (!row || row.attempts >= 5) return fail(400, 'Code expiré : demandez-en un nouveau');
  if (row.code_hash !== (await sha256(`${email}:${code}`))) {
    await db.prepare('UPDATE login_codes SET attempts = attempts + 1 WHERE id = ?').bind(row.id).run();
    return fail(400, 'Code incorrect');
  }
  let user = await db.prepare('SELECT id, email, ai_enabled, disabled FROM users WHERE email = ?').bind(email).first<User>();
  if (!user) {
    const isAdmin = admins(env).includes(email);
    const invite = normInvite(data.invite);
    if (!isAdmin) {
      const used = await db.prepare('UPDATE invites SET uses = uses + 1 WHERE code = ? AND uses < max_uses AND (expires_at IS NULL OR expires_at > ?)').bind(invite, now).run();
      if (!used.meta.changes) return fail(403, "Code d'invitation invalide ou épuisé");
    }
    await db.prepare('INSERT INTO users (email, created_at, ai_enabled, invite_code) VALUES (?, ?, ?, ?)').bind(email, now, isAdmin ? 1 : 0, isAdmin ? null : invite).run();
    user = await db.prepare('SELECT id, email, ai_enabled, disabled FROM users WHERE email = ?').bind(email).first<User>();
    if (user) await grantProducts(db, user.id, isAdmin ? [...PRODUCTS] : await inviteProducts(db, invite), isAdmin ? 'admin' : 'invite', now);
  } else if (!user.disabled && !admins(env).includes(email)) {
    await redeemExtra(db, user, normInvite(data.invite), now);
  }
  if (!user || user.disabled) return fail(403, 'Compte désactivé');
  await db.prepare('DELETE FROM login_codes WHERE email = ?').bind(email).run();
  return startSession(db, env, user, now);
}

function same(a: string, b: string) {
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

async function startSession(db: D1, env: Env, user: User, now: number) {
  const token = randomFrom('abcdefghijklmnopqrstuvwxyz0123456789', 48);
  await db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)').bind(await sha256(token), user.id, now + SESSION_TTL).run();
  const cookie = `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${SESSION_TTL / 1000}`;
  return json({ ok: true, email: user.email, ai: !!user.ai_enabled, admin: admins(env).includes(user.email), products: await userProducts(db, env, user, now) }, 200, { 'set-cookie': cookie });
}

/** Connexion sans e-mail (tant que l'envoi de mails n'est pas configuré) : le code d'invitation sert de clé personnelle ; l'administrateur utilise sa phrase secrète. */
async function direct(db: D1, env: Env, data: Record<string, unknown>, now: number) {
  const email = normEmail(data.email);
  if (!validEmail(email)) return fail(400, 'E-mail invalide');
  const isAdmin = admins(env).includes(email);
  const secret = String(data.secret ?? '');
  const invite = normInvite(data.invite);
  if (!(isAdmin && env.ADMIN_SECRET && secret) && mailReady(env)) return fail(400, "Utilisez le code reçu par e-mail");
  const recent = await db.prepare('SELECT COUNT(*) AS n FROM login_codes WHERE email = ? AND created_at > ?').bind(email, now - CODE_TTL).first<{ n: number }>();
  if ((recent?.n ?? 0) >= 10) return fail(429, 'Trop de tentatives : réessayez dans quelques minutes');
  await db.prepare('INSERT INTO login_codes (email, code_hash, expires_at, attempts, created_at) VALUES (?, ?, ?, 99, ?)').bind(email, 'direct', now + CODE_TTL, now).run();
  let user = await db.prepare('SELECT id, email, ai_enabled, disabled, invite_code FROM users WHERE email = ?').bind(email).first<User & { invite_code: string | null }>();
  if (isAdmin) {
    if (!env.ADMIN_SECRET || !secret || !same(await sha256(secret), await sha256(env.ADMIN_SECRET))) return fail(403, 'Phrase secrète incorrecte');
    if (!user) {
      await db.prepare('INSERT INTO users (email, created_at, ai_enabled) VALUES (?, ?, 1)').bind(email, now).run();
      user = await db.prepare('SELECT id, email, ai_enabled, disabled, invite_code FROM users WHERE email = ?').bind(email).first<User & { invite_code: string | null }>();
      if (user) await grantProducts(db, user.id, [...PRODUCTS], 'admin', now);
    }
  } else if (user) {
    if ((!user.invite_code || user.invite_code !== invite) && !(await redeemExtra(db, user, invite, now))) return fail(403, "Code d'invitation incorrect pour ce compte");
  } else {
    const used = await db.prepare('UPDATE invites SET uses = uses + 1 WHERE code = ? AND uses < max_uses AND (expires_at IS NULL OR expires_at > ?)').bind(invite, now).run();
    if (!used.meta.changes) return fail(403, "Code d'invitation invalide ou épuisé");
    await db.prepare('INSERT INTO users (email, created_at, ai_enabled, invite_code) VALUES (?, ?, 0, ?)').bind(email, now, invite).run();
    user = await db.prepare('SELECT id, email, ai_enabled, disabled, invite_code FROM users WHERE email = ?').bind(email).first<User & { invite_code: string | null }>();
    if (user) await grantProducts(db, user.id, await inviteProducts(db, invite), 'invite', now);
  }
  if (!user || user.disabled) return fail(403, 'Compte désactivé');
  return startSession(db, env, user, now);
}

const captchaOn = (env: Env) => !!env.TURNSTILE_SITEKEY && !!env.TURNSTILE_SECRET;

/** Vérifie le jeton Turnstile auprès de Cloudflare. Sans configuration : toujours vrai (fonction désactivée). */
async function captchaOk(env: Env, request: Request, token: unknown): Promise<boolean> {
  if (!captchaOn(env)) return true;
  const response = String(token ?? '');
  if (!response || response.length > 2048) return false;
  try {
    const form = new URLSearchParams({ secret: env.TURNSTILE_SECRET!, response });
    const ip = request.headers.get('cf-connecting-ip');
    if (ip) form.set('remoteip', ip);
    const result = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: form });
    return result.ok && ((await result.json()) as { success?: boolean }).success === true;
  } catch {
    return false;
  }
}

const b64url = (text: string) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const jsonPart = (text: string) => JSON.parse(new TextDecoder().decode(b64url(text))) as Record<string, any>;
const accessKeys = new Map<string, { at: number; keys: JsonWebKey[] }>();

/** Vérifie le jeton Cloudflare Access (RS256, émetteur, AUD, expiration) et renvoie l'e-mail authentifié, sinon null. */
async function accessEmail(env: Env, request: Request, now: number): Promise<string | null> {
  const team = (env.ACCESS_TEAM_DOMAIN ?? '').trim().toLowerCase();
  const aud = (env.ACCESS_AUD ?? '').trim();
  const token = request.headers.get('cf-access-jwt-assertion') ?? '';
  const parts = token.split('.');
  if (!team || !aud || parts.length !== 3) return null;
  try {
    const header = jsonPart(parts[0]);
    const payload = jsonPart(parts[1]);
    if (header.alg !== 'RS256' || payload.iss !== `https://${team}`) return null;
    if (!(Array.isArray(payload.aud) ? payload.aud : [payload.aud]).includes(aud)) return null;
    if (typeof payload.exp !== 'number' || payload.exp * 1000 <= now) return null;
    let cached = accessKeys.get(team);
    if (!cached || now - cached.at > 3_600_000 || !cached.keys.some((k) => (k as { kid?: string }).kid === header.kid)) {
      const response = await fetch(`https://${team}/cdn-cgi/access/certs`);
      if (!response.ok) return null;
      cached = { at: now, keys: ((await response.json()) as { keys: JsonWebKey[] }).keys ?? [] };
      accessKeys.set(team, cached);
    }
    const jwk = cached.keys.find((k) => (k as { kid?: string }).kid === header.kid);
    if (!jwk) return null;
    const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    const valid = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64url(parts[2]), new TextEncoder().encode(`${parts[0]}.${parts[1]}`));
    return valid && typeof payload.email === 'string' ? normEmail(payload.email) : null;
  } catch {
    return null;
  }
}

/** Connexion administrateur par Cloudflare Access : l'accès à /admin prouve l'e-mail ; seuls les e-mails de ADMIN_EMAILS obtiennent une session. */
async function accessLogin(db: D1, env: Env, request: Request, now: number) {
  if (!env.ACCESS_TEAM_DOMAIN || !env.ACCESS_AUD) return fail(404, 'Introuvable');
  const email = await accessEmail(env, request, now);
  if (!email || !admins(env).includes(email)) return fail(403, 'Accès administrateur refusé');
  let user = await db.prepare('SELECT id, email, ai_enabled, disabled FROM users WHERE email = ?').bind(email).first<User>();
  if (!user) {
    await db.prepare('INSERT INTO users (email, created_at, ai_enabled) VALUES (?, ?, 1)').bind(email, now).run();
    user = await db.prepare('SELECT id, email, ai_enabled, disabled FROM users WHERE email = ?').bind(email).first<User>();
  }
  if (!user || user.disabled) return fail(403, 'Compte désactivé');
  return startSession(db, env, user, now);
}

async function admin(db: D1, env: Env, user: User, path: string, request: Request, now: number) {
  if (!admins(env).includes(user.email)) return fail(403, 'Réservé aux administrateurs');
  if (path === '/api/admin/overview' && request.method === 'GET') {
    let users: { results: unknown[] };
    let plans: unknown[] = [];
    try {
      users = await db.prepare('SELECT u.id, u.email, u.created_at, u.ai_enabled, u.disabled, u.plan, u.extra_tokens, u.invite_code, COALESCE(t.input, 0) AS tokens_in, COALESCE(t.output, 0) AS tokens_out FROM users u LEFT JOIN ai_tokens t ON t.user_id = u.id AND t.month = ? ORDER BY u.id').bind(monthKey(now)).all();
      try {
        plans = (await db.prepare('SELECT id, name, monthly_tokens, price_note, public, active, stripe_price_id, features FROM plans ORDER BY monthly_tokens').all()).results;
      } catch {
        plans = (await db.prepare('SELECT id, name, monthly_tokens FROM plans ORDER BY monthly_tokens').all()).results;
      }
    } catch {
      users = await db.prepare('SELECT id, email, created_at, ai_enabled, disabled FROM users ORDER BY id').all();
    }
    let invites: { results: unknown[] };
    try {
      invites = await db.prepare('SELECT code, note, max_uses, uses, created_at, expires_at, sent_to, sent_at, products FROM invites ORDER BY created_at DESC').all();
    } catch {
      try {
        invites = await db.prepare('SELECT code, note, max_uses, uses, created_at, expires_at, sent_to, sent_at FROM invites ORDER BY created_at DESC').all();
      } catch {
        invites = await db.prepare('SELECT code, note, max_uses, uses, created_at, expires_at FROM invites ORDER BY created_at DESC').all();
      }
    }
    try {
      const access = await db.prepare('SELECT user_id, product, expires_at FROM product_access WHERE expires_at IS NULL OR expires_at > ?').bind(now).all<{ user_id: number; product: string; expires_at: number | null }>();
      const byUser = new Map<number, { product: string; expires_at: number | null }[]>();
      for (const a of access.results) byUser.set(a.user_id, [...(byUser.get(a.user_id) ?? []), { product: a.product, expires_at: a.expires_at }]);
      users = { results: (users.results as { id: number }[]).map((u) => ({ ...u, access: byUser.get(u.id) ?? [] })) };
    } catch {
      /* migration 0009 absente */
    }
    return json({ users: users.results, invites: invites.results, plans, sync: await syncStats(db, env, now), mail: !!(env.RESEND_API_KEY && env.MAIL_FROM) });
  }
  if (path === '/api/admin/feedback' && request.method === 'GET') {
    const rows = await db.prepare('SELECT id, created_at, email, rating, message, image FROM feedback ORDER BY id DESC LIMIT 100').all();
    return json({ feedback: rows.results });
  }
  if (path === '/api/admin/requests' && request.method === 'GET') {
    try {
      const rows = await db.prepare("SELECT id, email, name, message, product, status, created_at, handled_at, invite_code FROM invite_requests ORDER BY (status = 'pending') DESC, created_at DESC LIMIT 200").all();
      return json({ requests: rows.results, mail: mailReady(env) });
    } catch {
      return json({ requests: [], mail: mailReady(env), missing: true });
    }
  }
  if (path === '/api/admin/feedback/delete' && request.method === 'POST') {
    const data = await body(request);
    await db.prepare('DELETE FROM feedback WHERE id = ?').bind(Math.floor(Number(data?.id))).run();
    return json({ ok: true });
  }
  if (request.method !== 'POST') return fail(405, 'Méthode non permise');
  const data = await body(request);
  if (!data) return fail(400, 'Requête invalide');
  if (path === '/api/admin/invites') {
    const count = Math.min(20, Math.max(1, Math.floor(Number(data.count) || 1)));
    const maxUses = Math.min(100, Math.max(1, Math.floor(Number(data.maxUses) || 1)));
    const note = String(data.note ?? '').slice(0, 80);
    const wanted = cleanProducts(data.products);
    const products = (wanted.length ? wanted : [...PRODUCTS]).join(',');
    const codes: string[] = [];
    for (let i = 0; i < count; i++) {
      const code = newInviteCode();
      try {
        await db.prepare('INSERT INTO invites (code, note, max_uses, uses, created_at, products) VALUES (?, ?, ?, 0, ?, ?)').bind(code, note, maxUses, now, products).run();
      } catch {
        if (products !== PRODUCTS.join(',')) return fail(503, 'Migration 0009 manquante : impossible de créer un code limité à un produit');
        await db.prepare('INSERT INTO invites (code, note, max_uses, uses, created_at) VALUES (?, ?, ?, 0, ?)').bind(code, note, maxUses, now).run();
      }
      codes.push(code);
    }
    return json({ codes });
  }
  if (path === '/api/admin/invites/send') {
    const code = normInvite(String(data.code ?? ''));
    const to = String(data.to ?? '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to) || to.length > 120) return fail(400, 'Adresse e-mail invalide');
    const row = await db.prepare('SELECT code FROM invites WHERE code = ?').bind(code).first<{ code: string }>();
    if (!row) return fail(404, 'Code inconnu');
    const mail = inviteMail(code, normLang(data.lang), await inviteProducts(db, code));
    const canSend = !!(env.RESEND_API_KEY && env.MAIL_FROM);
    if (data.preview) return json({ ...mail, to, canSend });
    if (!canSend) return fail(503, "L'envoi d'e-mails n'est pas configuré");
    let already: { sent_to: string | null; sent_at: number | null } | null = null;
    try {
      already = await db.prepare('SELECT sent_to, sent_at FROM invites WHERE code = ?').bind(code).first();
    } catch {
      /* migration 0008 absente : envoi possible, mais sans marque « envoyé » */
    }
    if (already?.sent_at && !data.force) return fail(409, `Déjà envoyé à ${already.sent_to ?? 'un destinataire'}`);
    if (!(await sendMail(env, { to: [to], reply_to: CONTACT, subject: mail.subject, text: mail.text, highlight: code, cta: inviteCta(await inviteProducts(db, code), normLang(data.lang)) }))) return fail(502, "L'envoi a échoué");
    let marked = true;
    try {
      await db.prepare('UPDATE invites SET sent_to = ?, sent_at = ? WHERE code = ?').bind(to, now, code).run();
    } catch {
      marked = false; // migration 0008 absente
    }
    return json({ ok: true, sentTo: to, marked });
  }
  if (path === '/api/admin/requests/approve' || path === '/api/admin/requests/reject') {
    const approve = path.endsWith('approve');
    const row = await db.prepare('SELECT id, email, product, status FROM invite_requests WHERE id = ?').bind(Math.floor(Number(data.id))).first<{ id: number; email: string; product: string; status: string }>().catch(() => null);
    if (!row) return fail(404, 'Demande introuvable');
    if (row.status !== 'pending') return fail(409, 'Demande déjà traitée');
    const lang = normLang(data.lang);
    const send = (mail: { subject: string; text: string }, extra: EmailOptions = {}) => sendMail(env, { from: INVITE_SENDER, to: [row.email], reply_to: CONTACT, subject: mail.subject, text: mail.text, ...extra });
    if (!approve) {
      if (data.mail) {
        if (!env.RESEND_API_KEY) return fail(503, "L'envoi d'e-mails n'est pas configuré");
        if (!(await send(declineMail(lang)))) return fail(502, "L'envoi a échoué");
      }
      await db.prepare("UPDATE invite_requests SET status = 'rejected', handled_at = ? WHERE id = ?").bind(now, row.id).run();
      return json({ ok: true });
    }
    if (!env.RESEND_API_KEY) return fail(503, "L'envoi d'e-mails n'est pas configuré");
    const wanted = cleanProducts(data.products);
    const products = wanted.length ? wanted : cleanProducts(row.product);
    const code = newInviteCode();
    await db.prepare('INSERT INTO invites (code, note, max_uses, uses, created_at, products, sent_to, sent_at) VALUES (?, ?, 1, 0, ?, ?, ?, ?)').bind(code, row.email, now, products.join(','), row.email, now).run();
    if (!(await send(inviteMail(code, lang, products), { highlight: code, cta: inviteCta(products, lang) }))) {
      await db.prepare('DELETE FROM invites WHERE code = ?').bind(code).run();
      return fail(502, "L'envoi a échoué : le code n'a pas été créé");
    }
    await db.prepare("UPDATE invite_requests SET status = 'sent', handled_at = ?, invite_code = ? WHERE id = ?").bind(now, code, row.id).run();
    return json({ ok: true, code, products });
  }
  if (path === '/api/admin/plans') {
    const planId = String(data.id ?? '').trim().toLowerCase();
    const name = String(data.name ?? '').trim().slice(0, 60);
    if (!/^[a-z0-9-]{2,24}$/.test(planId) || !name) return fail(400, 'Identifiant (2-24 lettres/chiffres/tirets) et nom requis');
    const tokens = Math.min(1_000_000_000, Math.max(0, Math.floor(Number(data.monthlyTokens) || 0)));
    const priceNote = String(data.priceNote ?? '').trim().slice(0, 120);
    const features = JSON.stringify(cleanFeatures(data.features));
    const stripe = String(data.stripePriceId ?? '').trim().slice(0, 80) || null;
    const isPublic = data.public ? 1 : 0;
    const active = data.active === false ? 0 : 1;
    if (!active && (planId === 'beta' || planId === 'admin')) return fail(400, 'Ce forfait ne peut pas être désactivé');
    await db.prepare('INSERT INTO plans (id, name, monthly_tokens, price_note, public, active, stripe_price_id, features) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO UPDATE SET name = excluded.name, monthly_tokens = excluded.monthly_tokens, price_note = excluded.price_note, public = excluded.public, active = excluded.active, stripe_price_id = excluded.stripe_price_id, features = excluded.features').bind(planId, name, tokens, priceNote, isPublic, active, stripe, features).run();
    return json({ ok: true });
  }
  const id = Math.floor(Number(data.userId));
  if (!id) return fail(400, 'Utilisateur invalide');
  if (path === '/api/admin/users/access') {
    const product = String(data.product ?? '');
    if (!(PRODUCTS as readonly string[]).includes(product)) return fail(400, 'Produit inconnu');
    if (data.enabled) {
      const days = Math.floor(Number(data.days) || 0);
      await db.prepare('DELETE FROM product_access WHERE user_id = ? AND product = ?').bind(id, product).run().catch(() => null);
      await grantProducts(db, id, [product], 'admin', now, days > 0 ? now + Math.min(days, 3650) * 86_400_000 : null);
    } else {
      const target = await db.prepare('SELECT email FROM users WHERE id = ?').bind(id).first<{ email: string }>();
      if (target && admins(env).includes(target.email)) return fail(400, "Impossible de retirer l'accès d'un administrateur");
      try {
        await db.prepare('DELETE FROM product_access WHERE user_id = ? AND product = ?').bind(id, product).run();
      } catch {
        return fail(503, 'Migration 0009 manquante');
      }
    }
    return json({ ok: true });
  }
  if (path === '/api/admin/users/ai') {
    await db.prepare('UPDATE users SET ai_enabled = ? WHERE id = ?').bind(data.enabled ? 1 : 0, id).run();
    return json({ ok: true });
  }
  if (path === '/api/admin/users/plan') {
    const plan = String(data.plan ?? '');
    const current = await db.prepare('SELECT plan FROM users WHERE id = ?').bind(id).first<{ plan: string }>();
    let known: unknown;
    try {
      known = await db.prepare('SELECT id FROM plans WHERE id = ? AND (active = 1 OR id = ?)').bind(plan, current?.plan ?? '').first();
    } catch {
      known = await db.prepare('SELECT id FROM plans WHERE id = ?').bind(plan).first();
    }
    if (!known) return fail(400, 'Forfait inconnu ou désactivé');
    const extra = Math.min(100_000_000, Math.max(0, Math.floor(Number(data.extra) || 0)));
    await db.prepare('UPDATE users SET plan = ?, extra_tokens = ? WHERE id = ?').bind(plan, extra, id).run();
    return json({ ok: true });
  }
  if (path === '/api/admin/users/disable') {
    const target = await db.prepare('SELECT email FROM users WHERE id = ?').bind(id).first<{ email: string }>();
    if (target && admins(env).includes(target.email)) return fail(400, "Impossible de désactiver un administrateur");
    await db.prepare('UPDATE users SET disabled = ? WHERE id = ?').bind(data.disabled ? 1 : 0, id).run();
    if (data.disabled) await db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(id).run();
    return json({ ok: true });
  }
  return fail(404, 'Introuvable');
}

export const FEATURE_FLAGS = ['weekly_email', 'cloud_backup', 'multi_device_sync', 'ai_explain', 'ai_generate', 'export_pdf', 'exclusive_skins', 'priority_support'] as const;
export type Features = { max_children: number } & Record<(typeof FEATURE_FLAGS)[number], boolean>;
const ALL_FEATURES: Features = { max_children: 99, weekly_email: true, cloud_backup: true, multi_device_sync: true, ai_explain: true, ai_generate: true, export_pdf: true, exclusive_skins: true, priority_support: true };

/** Nettoie un objet d'avantages venant de la base ou de l'administrateur. */
export function cleanFeatures(raw: unknown): Features {
  const o = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const out = { max_children: Math.min(99, Math.max(1, Math.floor(Number(o.max_children) || 1))) } as Features;
  for (const k of FEATURE_FLAGS) out[k] = !!o[k] && o[k] !== '0';
  return out;
}

/** Forfait et avantages du compte. Les administrateurs ont tout ; sans la migration 0005, tout ce qui existait déjà reste permis. */
async function entitlements(db: D1, env: Env, user: User): Promise<{ plan: string; planName: string; priceNote: string; features: Features }> {
  if (admins(env).includes(user.email)) return { plan: 'admin', planName: 'Administrateur', priceNote: '', features: ALL_FEATURES };
  try {
    const row = await db.prepare('SELECT u.plan AS plan, p.name AS name, p.price_note AS note, p.features AS features FROM users u LEFT JOIN plans p ON p.id = u.plan WHERE u.id = ?').bind(user.id).first<{ plan: string; name: string | null; note: string | null; features: string | null }>();
    if (row?.features) return { plan: row.plan, planName: row.name ?? row.plan, priceNote: row.note ?? '', features: cleanFeatures(JSON.parse(row.features)) };
  } catch {
    /* migration absente ou JSON invalide */
  }
  return { plan: 'beta', planName: 'Bêta', priceNote: '', features: { ...ALL_FEATURES, multi_device_sync: false, ai_explain: false, ai_generate: false, export_pdf: false, exclusive_skins: false, priority_support: false } };
}

const monthKey = (at: number) => new Date(at).toISOString().slice(0, 7);

/** Quota mensuel de jetons : forfait du compte + jetons ajoutés par l'administrateur ; sans la migration 0004, non limité (le plafond par appel reste). */
async function tokenQuota(db: D1, env: Env, user: User, now: number): Promise<{ limit: number; used: number; plan: string } | null> {
  try {
    const row = await db.prepare('SELECT u.plan AS plan, u.extra_tokens AS extra, COALESCE(p.monthly_tokens, 0) AS base FROM users u LEFT JOIN plans p ON p.id = u.plan WHERE u.id = ?').bind(user.id).first<{ plan: string; extra: number; base: number }>();
    if (!row) return null;
    const usage = await db.prepare('SELECT input, output FROM ai_tokens WHERE user_id = ? AND month = ?').bind(user.id, monthKey(now)).first<{ input: number; output: number }>();
    let limit = row.base + row.extra;
    if (admins(env).includes(user.email)) limit = Math.max(limit, 5_000_000);
    return { limit, used: (usage?.input ?? 0) + (usage?.output ?? 0), plan: row.plan };
  } catch {
    return null;
  }
}

const AVG_CALL_TOKENS = 3000;

async function quotaMailOn(db: D1, user: User): Promise<boolean> {
  try {
    return !!(await db.prepare('SELECT quota_mail AS m FROM users WHERE id = ?').bind(user.id).first<{ m: number }>())?.m;
  } catch {
    return true;
  }
}

/** Prochain renouvellement du quota : le 1er du mois suivant (UTC). */
const nextReset = (at: number) => {
  const d = new Date(at);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1);
};

/** Appels restants estimés d'après la consommation moyenne du mois (3000 jetons par défaut). */
async function remainingCalls(db: D1, user: User, q: { limit: number; used: number }, now: number): Promise<number> {
  let avg = AVG_CALL_TOKENS;
  try {
    const row = await db.prepare('SELECT COALESCE(SUM(count), 0) AS n FROM ai_usage WHERE user_id = ? AND day LIKE ?').bind(user.id, `${monthKey(now)}%`).first<{ n: number }>();
    if (row && row.n > 0 && q.used > 0) avg = Math.max(500, q.used / row.n);
  } catch {
    /* valeur par défaut */
  }
  return Math.max(0, Math.floor((q.limit - q.used) / avg));
}

/** E-mail d'alerte quand le quota atteint 80 % puis 100 % (une fois par seuil et par mois, si le parent ne l'a pas désactivé). */
async function quotaAlert(db: D1, env: Env, user: User, limit: number, used: number, now: number) {
  if (!limit || !mailReady(env)) return;
  try {
    const percent = (used / limit) * 100;
    const bit = percent >= 100 ? 3 : percent >= 80 ? 1 : 0;
    if (!bit) return;
    const row = await db.prepare('SELECT t.warned AS warned, u.quota_mail AS on_ FROM ai_tokens t JOIN users u ON u.id = t.user_id WHERE t.user_id = ? AND t.month = ?').bind(user.id, monthKey(now)).first<{ warned: number; on_: number }>();
    if (!row || !row.on_ || (row.warned & bit) === bit) return;
    const full = bit === 3;
    const reset = new Date(nextReset(now)).toLocaleDateString('fr-FR', { timeZone: 'UTC' });
    const left = Math.max(0, limit - used);
    const text = full
      ? `Bonjour,\n\nVotre quota d'analyses par IA est épuisé pour ce mois-ci. Il sera renouvelé le ${reset}.\n\nPour continuer plus tôt ou obtenir plus de capacité, écrivez-nous : https://learn.couyaya.com/contact\n\nVous pouvez désactiver ces alertes dans l'espace parents (section IA).`
      : `Bonjour,\n\nVous avez utilisé 80 % de votre quota d'analyses par IA ce mois-ci : il reste environ ${left.toLocaleString('fr-FR')} jetons. Il sera renouvelé le ${reset}.\n\nPour obtenir plus de capacité, écrivez-nous : https://learn.couyaya.com/contact\n\nVous pouvez désactiver ces alertes dans l'espace parents (section IA).`;
    if (await sendMail(env, { to: [user.email], subject: full ? 'Couyaya : quota IA épuisé' : 'Couyaya : 80 % du quota IA utilisé', text, cta: { label: 'Nous contacter', url: 'https://learn.couyaya.com/contact' } })) await db.prepare('UPDATE ai_tokens SET warned = warned | ? WHERE user_id = ? AND month = ?').bind(bit, user.id, monthKey(now)).run();
  } catch {
    /* migration 0006 absente ou mail en échec : on ne bloque pas l'analyse */
  }
}

const MAX_IMAGE = 2_000_000;
const MAX_OUTPUT_TOKENS = 2048;

async function diagnose(db: D1, env: Env, user: User, request: Request, now: number) {
  if (!user.ai_enabled) return fail(403, "L'IA n'est pas activée pour ce compte");
  if (!env.GEMINI_API_KEY) return fail(503, 'IA non configurée');
  const data = await body(request);
  const image = typeof data?.image === 'string' ? data.image : '';
  const mime = String(data?.mime ?? 'image/png');
  const concepts = Array.isArray(data?.concepts) ? (data!.concepts as { id?: unknown; name?: unknown }[]) : [];
  if (!image || image.length > MAX_IMAGE || !/^image\/(png|jpeg|webp)$/.test(mime) || !concepts.length || concepts.length > 300) return fail(400, 'Requête invalide');
  const list = concepts.map((c) => ({ id: String(c.id ?? '').slice(0, 60), name: String(c.name ?? '').slice(0, 120) }));
  const limit = Number(env.AI_DAILY_LIMIT) || 30;
  const day = dayKey(now);
  if (await hit(db, `ai:${user.id}`, 6, 60_000, now)) return fail(429, 'Trop de demandes, patientez une minute');
  const total = await db.prepare('SELECT COALESCE(SUM(count), 0) AS n FROM ai_usage WHERE day = ?').bind(day).first<{ n: number }>();
  if ((total?.n ?? 0) >= (Number(env.AI_GLOBAL_DAILY_LIMIT) || 500)) return fail(429, "Limite globale d'utilisation de l'IA atteinte pour aujourd'hui");
  await db.prepare('INSERT OR IGNORE INTO ai_usage (user_id, day, count) VALUES (?, ?, 0)').bind(user.id, day).run();
  const claimed = await db.prepare('UPDATE ai_usage SET count = count + 1 WHERE user_id = ? AND day = ? AND count < ?').bind(user.id, day, limit).run();
  if (!claimed.meta.changes) return fail(429, "Limite quotidienne d'utilisation de l'IA atteinte");
  const quota = await tokenQuota(db, env, user, now);
  if (quota && quota.used >= quota.limit) return fail(429, 'Quota mensuel de l’IA épuisé');
  const model = env.GEMINI_MODEL || 'gemini-flash-latest';
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
    body: JSON.stringify({
      contents: [{ parts: [{ text: buildPrompt(list) }, { inline_data: { mime_type: mime, data: image } }] }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0, maxOutputTokens: MAX_OUTPUT_TOKENS }
    })
  });
  if (!response.ok) return fail(502, `IA indisponible (${response.status})`);
  const result = (await response.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[]; usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; thoughtsTokenCount?: number } };
  if (quota) {
    const input = Math.max(0, Math.floor(result.usageMetadata?.promptTokenCount ?? 0));
    const output = Math.max(0, Math.floor((result.usageMetadata?.candidatesTokenCount ?? 0) + (result.usageMetadata?.thoughtsTokenCount ?? 0)));
    await db.prepare('INSERT INTO ai_tokens (user_id, month, input, output) VALUES (?, ?, ?, ?) ON CONFLICT (user_id, month) DO UPDATE SET input = input + excluded.input, output = output + excluded.output').bind(user.id, monthKey(now), input, output).run();
    await quotaAlert(db, env, user, quota.limit, quota.used + input + output, now);
  }
  return json({ text: result.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '' });
}

/** Suppression du compte à la demande de l'intéressé (RGPD art. 17) : e-mail à retaper, administrateurs exclus. */
async function deleteAccount(db: D1, env: Env, user: User, request: Request): Promise<Response> {
  const data = await body(request);
  if (!data || String(data.email ?? '').trim().toLowerCase() !== user.email) return fail(400, 'Retapez votre adresse e-mail pour confirmer');
  if (admins(env).includes(user.email)) return fail(403, 'Un compte administrateur ne se supprime pas ici');
  await db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(user.id).run();
  await db.prepare('DELETE FROM ai_usage WHERE user_id = ?').bind(user.id).run();
  try {
    await db.prepare('DELETE FROM ai_tokens WHERE user_id = ?').bind(user.id).run();
  } catch {
    /* migration 0004 absente */
  }
  await db.prepare('DELETE FROM login_codes WHERE email = ?').bind(user.email).run();
  for (const table of ['backups', 'report_prefs']) await db.prepare(`DELETE FROM ${table} WHERE user_id = ?`).bind(user.id).run();
  await db.prepare('DELETE FROM sync_state WHERE user_id = ?').bind(user.id).run().catch(() => {}); // migration 0010 peut manquer
  await db.prepare('UPDATE feedback SET user_id = NULL, email = \'\' WHERE user_id = ?').bind(user.id).run();
  await db.prepare('DELETE FROM users WHERE id = ?').bind(user.id).run();
  return json({ ok: true }, 200, { 'set-cookie': `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0` });
}

const TOPICS: Record<string, string> = { question: 'Question', invite: "Demande de code d'invitation (Couyaya Learn)", 'invite-code': "Demande de code d'invitation (Code de la route)", bug: 'Problème', autre: 'Autre' };
/** Anti-abus simple : 5 messages par heure et par adresse IP (mémoire de l'instance, suffisant contre un envoi répété). */
const contactLog = new Map<string, number[]>();

/** Mémorise une demande de code pour /admin (migration 0011). Une seule demande en attente par adresse : pas d'écriture en double. Sans la table, ignoré. */
async function saveInviteRequest(db: D1, email: string, name: string, message: string, product: string, now: number) {
  try {
    if (await db.prepare("SELECT id FROM invite_requests WHERE email = ? AND status = 'pending'").bind(email).first()) return;
    await db.prepare('INSERT INTO invite_requests (email, name, message, product, status, created_at) VALUES (?, ?, ?, ?, ?, ?)').bind(email, name, message, product, 'pending', now).run();
  } catch {
    /* migration 0011 absente */
  }
}

/** Formulaire de contact : e-mail envoyé via Resend à l'éditeur ; sans Resend, la page retombe sur mailto. */
async function contact(env: Env, request: Request, now: number): Promise<Response> {
  if (request.method !== 'POST') return fail(405, 'Méthode non permise');
  const data = await body(request);
  if (!data) return fail(400, 'Requête invalide');
  // Champ piège : un humain ne le remplit pas. On répond « ok » pour ne rien apprendre aux robots.
  if (String(data.website ?? '') !== '') return json({ ok: true });
  const email = normEmail(data.email);
  const message = String(data.message ?? '').trim();
  const name = String(data.name ?? '').trim().slice(0, 80);
  const topic = TOPICS[String(data.topic ?? '')] ?? TOPICS.question;
  if (!validEmail(email)) return fail(400, 'E-mail invalide');
  if (message.length < 10 || message.length > 2000) return fail(400, 'Le message doit faire entre 10 et 2000 caractères');
  if (!(await captchaOk(env, request, data.captcha))) return fail(400, 'Vérification anti-robot échouée : rechargez la page et réessayez');
  if (limited(request, 'contact', 5, now) || (env.DB && ((await hit(env.DB, `contact:${ipOf(request)}`, 5, 3_600_000, now)) || (await hit(env.DB, 'contact:all', 100, DAY, now))))) return fail(429, 'Trop de messages, réessayez plus tard');
  const topicKey = String(data.topic ?? '');
  if (env.DB && (topicKey === 'invite' || topicKey === 'invite-code')) await saveInviteRequest(env.DB, email, name, message, topicKey === 'invite-code' ? 'code' : 'learn', now);
  if (!mailReady(env)) return json({ error: "L'envoi n'est pas encore activé", mailto: true }, 503);
  const ok = await sendMail(env, { to: [env.CONTACT_TO || 'contact@couyaya.com'], reply_to: email, subject: `[Couyaya] ${topic}`, text: `${name ? `De : ${name} <${email}>` : `De : ${email}`}\nSujet : ${topic}\n\n${message}` });
  return ok ? json({ ok: true }) : json({ error: "L'envoi a échoué", mailto: true }, 502);
}

/** Liste d'attente « Code de la route » : e-mail seul, consentement explicite côté formulaire, limite par IP. */
async function waitlist(db: D1, env: Env, request: Request, now: number): Promise<Response> {
  if (request.method !== 'POST') return fail(405, 'Méthode non permise');
  const data = await body(request);
  if (!data) return fail(400, 'Requête invalide');
  if (String(data.website ?? '') !== '') return json({ ok: true });
  const email = normEmail(data.email);
  if (!validEmail(email)) return fail(400, 'E-mail invalide');
  if (data.consent !== true) return fail(400, 'Le consentement est requis');
  if (!(await captchaOk(env, request, data.captcha))) return fail(400, 'Vérification anti-robot échouée : rechargez la page et réessayez');
  if (limited(request, 'waitlist', 5, now) || (await hit(db, `waitlist:${ipOf(request)}`, 5, 3_600_000, now)) || (await hit(db, 'waitlist:all', 300, DAY, now))) return fail(429, 'Trop de demandes, réessayez plus tard');
  try {
    await db.prepare('INSERT OR IGNORE INTO code_waitlist (email, lang, created_at) VALUES (?, ?, ?)').bind(email, data.lang === 'zh' ? 'zh' : 'fr', now).run();
  } catch {
    return json({ error: "L'inscription n'est pas encore disponible", mailto: true }, 503);
  }
  return json({ ok: true });
}

/** Limite simple par adresse IP (mémoire de l'instance) : `max` appels par heure et par service. */
function limited(request: Request, service: string, max: number, now: number) {
  const key = `${service}:${request.headers.get('cf-connecting-ip') ?? 'inconnu'}`;
  const recent = (contactLog.get(key) ?? []).filter((t) => now - t < 3_600_000);
  if (recent.length >= max) return true;
  contactLog.set(key, [...recent, now]);
  return false;
}

const MAX_SHOT = 450_000;
const MAX_BACKUP = 1_500_000;

/** Avis des testeurs : note, message, capture facultative (réduite sur l'appareil). Visible dans /admin. */
async function feedback(db: D1, request: Request, user: User | null, now: number): Promise<Response> {
  if (request.method !== 'POST') return fail(405, 'Méthode non permise');
  const data = await body(request);
  if (!data) return fail(400, 'Requête invalide');
  if (String(data.website ?? '') !== '') return json({ ok: true });
  const rating = Math.floor(Number(data.rating));
  const message = String(data.message ?? '').trim().slice(0, 2000);
  const image = typeof data.image === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(data.image) ? data.image : null;
  if (!(rating >= 1 && rating <= 5)) return fail(400, 'Note invalide');
  if (typeof data.image === 'string' && data.image && (!image || image.length > MAX_SHOT)) return fail(400, 'Capture invalide ou trop lourde');
  if (!message && !image) return fail(400, 'Écrivez un message');
  if ((await hit(db, `feedback:${ipOf(request)}`, 10, 3_600_000, now)) || (await hit(db, 'feedback:all', 500, DAY, now))) return fail(429, 'Trop d’avis envoyés, réessayez plus tard');
  await db.prepare('INSERT INTO feedback (created_at, user_id, email, rating, message, image) VALUES (?, ?, ?, ?, ?, ?)').bind(now, user?.id ?? null, user?.email ?? '', rating, message, image).run();
  return json({ ok: true });
}

/** Sauvegarde en ligne : un seul blob par compte, déjà chiffré par l'appareil. */
async function backup(db: D1, env: Env, user: User, request: Request, now: number): Promise<Response> {
  if (request.method === 'GET') {
    const row = await db.prepare('SELECT updated_at, data FROM backups WHERE user_id = ?').bind(user.id).first<{ updated_at: number; data: string }>();
    return row ? json({ updatedAt: row.updated_at, data: row.data }) : fail(404, 'Aucune sauvegarde');
  }
  if (request.method === 'DELETE') {
    await db.prepare('DELETE FROM backups WHERE user_id = ?').bind(user.id).run();
    return json({ ok: true });
  }
  if (!(await entitlements(db, env, user)).features.cloud_backup) return fail(403, 'La sauvegarde en ligne n’est pas incluse dans votre forfait');
  if (request.method !== 'PUT') return fail(405, 'Méthode non permise');
  const data = await body(request);
  const blob = typeof data?.data === 'string' ? data.data : '';
  if (!blob || !blob.startsWith('cyb1.')) return fail(400, 'Requête invalide');
  if (blob.length > MAX_BACKUP) return fail(413, 'Sauvegarde trop volumineuse');
  await db.prepare('INSERT INTO backups (user_id, updated_at, data) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET updated_at = excluded.updated_at, data = excluded.data').bind(user.id, now, blob).run();
  return json({ ok: true, updatedAt: now });
}

/* ---- Synchronisation multi-appareils : un instantané compressé par compte, écritures plafonnées par jour ---- */
const MAX_SYNC = 1_500_000;
/** Lignes écrites par synchronisation : l'instantané + le compteur du jour. */
const SYNC_ROWS = 2;
const dayNum = (at: number) => Math.floor(at / DAY);
const syncBudget = (env: Env) => Math.max(1000, Math.floor(Number(env.SYNC_DAILY_ROWS) || 60_000));

/** ok < 70 % du budget du jour ; slow de 70 à 90 % (intervalle minimal 30 min) ; paused au-delà (données gardées sur l'appareil, reprise le lendemain UTC). */
export function syncMode(rows: number, budget: number): 'ok' | 'slow' | 'paused' {
  return rows >= budget * 0.9 ? 'paused' : rows >= budget * 0.7 ? 'slow' : 'ok';
}
const SYNC_MIN_GAP = { ok: 2 * 60_000, slow: 30 * 60_000 };
const SYNC_CLIENT_MIN = { ok: 10, slow: 60, paused: 0 };

async function syncRows(db: D1, now: number): Promise<number> {
  const row = await db.prepare('SELECT rows FROM sync_usage WHERE day = ?').bind(dayNum(now)).first<{ rows: number }>();
  return row?.rows ?? 0;
}

async function sync(db: D1, env: Env, user: User, request: Request, now: number): Promise<Response> {
  try {
    const mode = syncMode(await syncRows(db, now), syncBudget(env));
    const info = { mode, minMin: SYNC_CLIENT_MIN[mode], resumeAt: (dayNum(now) + 1) * DAY };
    const row = await db.prepare('SELECT rev, updated_at, data FROM sync_state WHERE user_id = ?').bind(user.id).first<{ rev: number; updated_at: number; data: string }>();
    if (request.method === 'GET') {
      if (!row) return fail(404, 'Aucune donnée synchronisée', info);
      const known = Number(new URL(request.url).searchParams.get('rev'));
      if (known && known === row.rev) return json({ ...info, rev: row.rev, updatedAt: row.updated_at, same: true });
      return json({ ...info, rev: row.rev, updatedAt: row.updated_at, data: row.data });
    }
    if (request.method === 'DELETE') {
      await db.prepare('DELETE FROM sync_state WHERE user_id = ?').bind(user.id).run();
      return json({ ok: true });
    }
    if (request.method !== 'PUT') return fail(405, 'Méthode non permise');
    const data = await body(request);
    const blob = typeof data?.data === 'string' ? data.data : '';
    if (!blob.startsWith('cys1.')) return fail(400, 'Requête invalide');
    if (blob.length > MAX_SYNC) return fail(413, 'Données trop volumineuses pour la synchronisation');
    if (mode === 'paused') return fail(503, 'Synchronisation en pause pour aujourd’hui : vos données restent sur l’appareil', { ...info, paused: true });
    if (row && now - row.updated_at < SYNC_MIN_GAP[mode]) return fail(429, 'Synchronisation trop fréquente', { ...info, retryAfter: row.updated_at + SYNC_MIN_GAP[mode] - now });
    const baseRev = Math.floor(Number(data?.baseRev) || 0);
    let rev: number;
    if (!row) {
      const r = await db.prepare('INSERT INTO sync_state (user_id, rev, updated_at, data) VALUES (?, 1, ?, ?) ON CONFLICT(user_id) DO NOTHING').bind(user.id, now, blob).run();
      if (!r.meta.changes) return fail(409, 'Conflit', { ...info, conflict: true });
      rev = 1;
    } else {
      if (baseRev !== row.rev) return fail(409, 'Conflit : une autre tablette a synchronisé entre-temps', { ...info, conflict: true, rev: row.rev });
      const r = await db.prepare('UPDATE sync_state SET rev = rev + 1, updated_at = ?, data = ? WHERE user_id = ? AND rev = ?').bind(now, blob, user.id, row.rev).run();
      if (!r.meta.changes) return fail(409, 'Conflit', { ...info, conflict: true });
      rev = row.rev + 1;
    }
    await db.prepare('INSERT INTO sync_usage (day, rows) VALUES (?, ?) ON CONFLICT(day) DO UPDATE SET rows = rows + excluded.rows').bind(dayNum(now), SYNC_ROWS).run();
    if (Math.random() < 0.02) await db.prepare('DELETE FROM sync_usage WHERE day < ?').bind(dayNum(now) - 60).run();
    return json({ ...info, ok: true, rev, updatedAt: now });
  } catch {
    return fail(503, 'Synchronisation indisponible (migration 0010 manquante ?)');
  }
}

/** Pour /admin : usage du jour et des 14 derniers jours, par rapport au budget. */
async function syncStats(db: D1, env: Env, now: number) {
  try {
    const days = (await db.prepare('SELECT day, rows FROM sync_usage WHERE day > ? ORDER BY day DESC').bind(dayNum(now) - 14).all<{ day: number; rows: number }>()).results;
    const families = await db.prepare('SELECT COUNT(*) AS n FROM sync_state').first<{ n: number }>();
    const budget = syncBudget(env);
    const today = days.find((d) => d.day === dayNum(now))?.rows ?? 0;
    return { budget, today, mode: syncMode(today, budget), families: families?.n ?? 0, days: days.map((d) => ({ date: new Date(d.day * DAY).toISOString().slice(0, 10), rows: d.rows })) };
  } catch {
    return null;
  }
}

interface Summary {
  week: string;
  children: { name: string; questions: number; correct: number; days: number; strong: string[]; weak: string[]; stars: number }[];
}
function cleanSummary(raw: unknown): Summary | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (!Array.isArray(r.children) || r.children.length > 8) return null;
  const num = (v: unknown) => Math.max(0, Math.min(100_000, Math.floor(Number(v) || 0)));
  const list = (v: unknown) => (Array.isArray(v) ? v.slice(0, 3).map((x) => String(x).slice(0, 40)) : []);
  return {
    week: String(r.week ?? '').slice(0, 10),
    children: r.children.map((c: Record<string, unknown>) => ({
      name: String(c.name ?? '').slice(0, 30),
      questions: num(c.questions),
      correct: num(c.correct),
      days: Math.min(7, num(c.days)),
      strong: list(c.strong),
      weak: list(c.weak),
      stars: num(c.stars)
    }))
  };
}

/** Préférence de rapport hebdomadaire (désactivée par défaut) et dernier résumé envoyé par l'appareil. */
async function report(db: D1, env: Env, user: User, request: Request, now: number): Promise<Response> {
  if (request.method === 'GET') {
    const row = await db.prepare('SELECT weekly FROM report_prefs WHERE user_id = ?').bind(user.id).first<{ weekly: number }>();
    return json({ weekly: !!row?.weekly });
  }
  if (request.method !== 'PUT') return fail(405, 'Méthode non permise');
  const data = await body(request);
  if (!data) return fail(400, 'Requête invalide');
  const weekly = data.weekly ? 1 : 0;
  if (weekly && !(await entitlements(db, env, user)).features.weekly_email) return fail(403, 'Le rapport hebdomadaire n’est pas inclus dans votre forfait');
  const summary = weekly ? cleanSummary(data.summary) : null;
  await db.prepare('INSERT OR IGNORE INTO report_prefs (user_id, weekly, token) VALUES (?, 0, ?)').bind(user.id, randomFrom('abcdefghijklmnopqrstuvwxyz0123456789', 32)).run();
  if (!weekly) await db.prepare('UPDATE report_prefs SET weekly = 0, summary = NULL, summary_at = NULL WHERE user_id = ?').bind(user.id).run();
  else if (summary) await db.prepare('UPDATE report_prefs SET weekly = 1, summary = ?, summary_at = ? WHERE user_id = ?').bind(JSON.stringify(summary), now, user.id).run();
  else await db.prepare('UPDATE report_prefs SET weekly = 1 WHERE user_id = ?').bind(user.id).run();
  return json({ ok: true, weekly: !!weekly });
}

const pct = (a: number, b: number) => (b ? Math.round((100 * a) / b) : 0);
export function reportText(summary: Summary, unsubscribe: string): string {
  const lines = ['Bonjour,', '', 'Voici la semaine de vos enfants sur Couyaya :', ''];
  for (const c of summary.children) {
    if (!c.questions) lines.push(`• ${c.name || 'Votre enfant'} : pas d'exercice cette semaine. Une petite séance de 10 minutes suffit pour reprendre le rythme !`);
    else {
      lines.push(`• ${c.name || 'Votre enfant'} : ${c.questions} questions sur ${c.days} jour${c.days > 1 ? 's' : ''}, ${pct(c.correct, c.questions)} % de réussite, ${c.stars} étoile${c.stars > 1 ? 's' : ''}.`);
      if (c.strong.length) lines.push(`   Points forts : ${c.strong.join(', ')}.`);
      if (c.weak.length) lines.push(`   À retravailler : ${c.weak.join(', ')}.`);
    }
  }
  lines.push('', 'Bravo à tous : ce sont les petites séances régulières qui font les grands progrès. 🦆', '', `Se désabonner de ce rapport : ${unsubscribe}`);
  return lines.join('\n');
}

/** Appelée chaque semaine par une tâche planifiée (en-tête x-cron-secret). N'envoie que si le parent l'a activé et que Resend est prêt. */
async function weeklyReports(db: D1, env: Env, request: Request, now: number): Promise<Response> {
  if (request.method !== 'POST') return fail(405, 'Méthode non permise');
  if (!env.CRON_SECRET || !same(await sha256(request.headers.get('x-cron-secret') ?? ''), await sha256(env.CRON_SECRET))) return fail(403, 'Interdit');
  if (!mailReady(env)) return json({ sent: 0, skipped: 'mail non configuré' });
  const rows = await db
    .prepare('SELECT p.user_id, p.token, p.summary, u.email FROM report_prefs p JOIN users u ON u.id = p.user_id WHERE p.weekly = 1 AND u.disabled = 0 AND p.summary IS NOT NULL AND p.summary_at > ? AND p.last_sent < ? LIMIT 200')
    .bind(now - 8 * 86_400_000, now - 6 * 86_400_000)
    .all<{ user_id: number; token: string; summary: string; email: string }>();
  const origin = new URL(request.url).origin;
  let sent = 0;
  for (const row of rows.results) {
    let summary: Summary | null = null;
    try {
      summary = cleanSummary(JSON.parse(row.summary));
    } catch {
      /* résumé illisible : ignoré */
    }
    if (!summary) continue;
    const unsubscribe = `${origin}/api/report/unsubscribe?t=${row.token}`;
    if (await sendMail(env, { to: [row.email], subject: 'Couyaya : la semaine de vos enfants', text: reportText(summary, unsubscribe), headers: { 'List-Unsubscribe': `<${unsubscribe}>` }, cta: { label: 'Ouvrir Couyaya', url: 'https://learn.couyaya.com' } })) {
      sent++;
      await db.prepare('UPDATE report_prefs SET last_sent = ? WHERE user_id = ?').bind(now, row.user_id).run();
    }
  }
  return json({ sent });
}

/** Lien de désabonnement du courriel : public, par jeton secret. */
async function unsubscribe(db: D1, request: Request): Promise<Response> {
  const token = new URL(request.url).searchParams.get('t') ?? '';
  if (token.length >= 16) await db.prepare('UPDATE report_prefs SET weekly = 0, summary = NULL, summary_at = NULL WHERE token = ?').bind(token).run();
  const page = '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Couyaya</title><body style="font-family:sans-serif;max-width:30rem;margin:3rem auto;padding:0 1rem"><h1>Désabonnement effectué</h1><p>Vous ne recevrez plus le rapport hebdomadaire de Couyaya. Vous pouvez le réactiver à tout moment depuis l’espace parents.</p><p><a href="/">Retour à Couyaya</a></p>';
  return new Response(page, { status: 200, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
}

export async function handle(request: Request, env: Env, now = Date.now()): Promise<Response> {
  try {
    return await handleInner(request, env, now);
  } catch {
    return fail(500, 'Le service de comptes n’est pas prêt (base de données non initialisée ?).');
  }
}

async function handleInner(request: Request, env: Env, now: number): Promise<Response> {
  const path = new URL(request.url).pathname.replace(/\/+$/, '');
  const db = env.DB;
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    const origin = request.headers.get('origin');
    if (origin && originHost(origin) !== new URL(request.url).host) return fail(403, 'Origine refusée');
  }
  if (path === '/api/status') return json({ accounts: !!db, gate: !!db && env.GATE === 'on', mail: mailReady(env), captcha: captchaOn(env) ? env.TURNSTILE_SITEKEY : '' });
  if (path === '/api/contact') return contact(env, request, now);
  if (!db) return fail(503, 'Comptes non configurés');
  if (path === '/api/waitlist') return waitlist(db, env, request, now);
  if (path === '/api/auth/request' || path === '/api/auth/verify') {
    if (request.method !== 'POST') return fail(405, 'Méthode non permise');
    if (await hit(db, `auth:${ipOf(request)}`, 30, 10 * 60_000, now)) return fail(429, 'Trop de tentatives, réessayez dans quelques minutes');
    const data = await body(request);
    if (!data) return fail(400, 'Requête invalide');
    if (path.endsWith('request') && !(await captchaOk(env, request, data.captcha))) return fail(400, 'Vérification anti-robot échouée : rechargez la page et réessayez');
    return path.endsWith('request') ? requestCode(db, env, data, now) : verifyCode(db, env, data, now);
  }
  if (path === '/api/auth/direct') {
    if (request.method !== 'POST') return fail(405, 'Méthode non permise');
    if (await hit(db, `auth:${ipOf(request)}`, 30, 10 * 60_000, now)) return fail(429, 'Trop de tentatives, réessayez dans quelques minutes');
    const data = await body(request);
    return data ? direct(db, env, data, now) : fail(400, 'Requête invalide');
  }
  if (path === '/api/admin/session') {
    if (request.method !== 'POST') return fail(405, 'Méthode non permise');
    if (await hit(db, `auth:${ipOf(request)}`, 30, 10 * 60_000, now)) return fail(429, 'Trop de tentatives, réessayez dans quelques minutes');
    return accessLogin(db, env, request, now);
  }
  if (path === '/api/logout' && request.method === 'POST') {
    const token = cookieOf(request, COOKIE);
    if (token) await db.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256(token)).run();
    return json({ ok: true }, 200, { 'set-cookie': `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0` });
  }
  if (path === '/api/report/unsubscribe') return unsubscribe(db, request);
  if (path === '/api/cron/weekly') return weeklyReports(db, env, request, now);
  const user = await sessionUser(db, request, now);
  if (path === '/api/feedback') return feedback(db, request, user, now);
  if (!user) return fail(401, 'Non connecté');
  if (path === '/api/backup') return backup(db, env, user, request, now);
  if (path === '/api/sync') return (await userProducts(db, env, user, now)).length ? sync(db, env, user, request, now) : fail(403, 'Aucun accès actif : la synchronisation est réservée aux comptes ayant accès à un produit');
  if (path === '/api/report') return report(db, env, user, request, now);
  if (path === '/api/me') {
    const q = await tokenQuota(db, env, user, now);
    const ent = await entitlements(db, env, user);
    return json({ ...ent, email: user.email, ai: !!user.ai_enabled, admin: admins(env).includes(user.email), products: await userProducts(db, env, user, now), ...(q ? { quota: { used: q.used, limit: q.limit, percent: q.limit ? Math.min(100, Math.round((q.used / q.limit) * 100)) : 100, remainingCalls: await remainingCalls(db, user, q, now), resetAt: nextReset(now), mail: await quotaMailOn(db, user) } } : {}) });
  }
  if (path === '/api/me/prefs' && request.method === 'PUT') {
    const data = await body(request);
    if (!data) return fail(400, 'Requête invalide');
    try {
      await db.prepare('UPDATE users SET quota_mail = ? WHERE id = ?').bind(data.quotaMail ? 1 : 0, user.id).run();
    } catch {
      return fail(503, 'Migration manquante');
    }
    return json({ ok: true });
  }
  if (path === '/api/account/delete' && request.method === 'POST') return deleteAccount(db, env, user, request);
  if (path === '/api/ai/diagnose' && request.method === 'POST') return diagnose(db, env, user, request, now);
  if (path.startsWith('/api/admin/')) return admin(db, env, user, path, request, now);
  return fail(404, 'Introuvable');
}
