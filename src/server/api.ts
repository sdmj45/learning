/** API des comptes Couyaya (Cloudflare Pages Functions + D1). Les progrès des enfants ne passent jamais ici : seuls
 *  l'e-mail du parent, les invitations, les sessions et l'usage de l'IA sont stockés. */
import { buildPrompt } from '../lib/ai/prompt';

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
  /** Destinataire du formulaire de contact (par défaut contact@couyaya.com). */
  CONTACT_TO?: string;
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
  AI_DAILY_LIMIT?: string;
  /** Test uniquement : renvoie le code dans la réponse au lieu de l'envoyer. Jamais en production. */
  ECHO_CODES?: string;
}

const DAY = 86_400_000;
const CODE_TTL = 10 * 60_000;
const SESSION_TTL = 30 * DAY;
const COOKIE = 'cy_session';
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

const json = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers } });
const fail = (status: number, error: string) => json({ error }, status);

export async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}
const randomFrom = (alphabet: string, n: number) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => alphabet[b % alphabet.length]).join('');
export const newInviteCode = () => `${randomFrom(ALPHABET, 4)}-${randomFrom(ALPHABET, 4)}`;
const normInvite = (code: unknown) => String(code ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^(.{4})(.{4})$/, '$1-$2');
const normEmail = (email: unknown) => String(email ?? '').trim().toLowerCase();
const validEmail = (email: string) => email.length <= 120 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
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
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      from: env.MAIL_FROM,
      to: [email],
      subject: `Votre code Couyaya : ${code}`,
      text: `Votre code de connexion Couyaya est ${code}. Il est valable 10 minutes.\n\nSi vous n'êtes pas à l'origine de cette demande, ignorez ce message.`
    })
  });
  return response.ok;
}

async function body(request: Request): Promise<Record<string, unknown> | null> {
  if (!(request.headers.get('content-type') ?? '').includes('application/json')) return null;
  try {
    const data = await request.json();
    return data && typeof data === 'object' ? (data as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

async function inviteOk(db: D1, code: string, now: number) {
  const row = await db.prepare('SELECT uses, max_uses, expires_at FROM invites WHERE code = ?').bind(code).first<{ uses: number; max_uses: number; expires_at: number | null }>();
  return !!row && row.uses < row.max_uses && (!row.expires_at || row.expires_at > now);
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
  return json({ ok: true, email: user.email, ai: !!user.ai_enabled, admin: admins(env).includes(user.email) }, 200, { 'set-cookie': cookie });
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
    }
  } else if (user) {
    if (!user.invite_code || user.invite_code !== invite) return fail(403, "Code d'invitation incorrect pour ce compte");
  } else {
    const used = await db.prepare('UPDATE invites SET uses = uses + 1 WHERE code = ? AND uses < max_uses AND (expires_at IS NULL OR expires_at > ?)').bind(invite, now).run();
    if (!used.meta.changes) return fail(403, "Code d'invitation invalide ou épuisé");
    await db.prepare('INSERT INTO users (email, created_at, ai_enabled, invite_code) VALUES (?, ?, 0, ?)').bind(email, now, invite).run();
    user = await db.prepare('SELECT id, email, ai_enabled, disabled, invite_code FROM users WHERE email = ?').bind(email).first<User & { invite_code: string | null }>();
  }
  if (!user || user.disabled) return fail(403, 'Compte désactivé');
  return startSession(db, env, user, now);
}

async function admin(db: D1, env: Env, user: User, path: string, request: Request, now: number) {
  if (!admins(env).includes(user.email)) return fail(403, 'Réservé aux administrateurs');
  if (path === '/api/admin/overview' && request.method === 'GET') {
    const users = await db.prepare('SELECT id, email, created_at, ai_enabled, disabled FROM users ORDER BY id').all();
    const invites = await db.prepare('SELECT code, note, max_uses, uses, created_at, expires_at FROM invites ORDER BY created_at DESC').all();
    return json({ users: users.results, invites: invites.results });
  }
  if (request.method !== 'POST') return fail(405, 'Méthode non permise');
  const data = await body(request);
  if (!data) return fail(400, 'Requête invalide');
  if (path === '/api/admin/invites') {
    const count = Math.min(20, Math.max(1, Math.floor(Number(data.count) || 1)));
    const maxUses = Math.min(100, Math.max(1, Math.floor(Number(data.maxUses) || 1)));
    const note = String(data.note ?? '').slice(0, 80);
    const codes: string[] = [];
    for (let i = 0; i < count; i++) {
      const code = newInviteCode();
      await db.prepare('INSERT INTO invites (code, note, max_uses, uses, created_at) VALUES (?, ?, ?, 0, ?)').bind(code, note, maxUses, now).run();
      codes.push(code);
    }
    return json({ codes });
  }
  const id = Math.floor(Number(data.userId));
  if (!id) return fail(400, 'Utilisateur invalide');
  if (path === '/api/admin/users/ai') {
    await db.prepare('UPDATE users SET ai_enabled = ? WHERE id = ?').bind(data.enabled ? 1 : 0, id).run();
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

const MAX_IMAGE = 2_000_000;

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
  await db.prepare('INSERT OR IGNORE INTO ai_usage (user_id, day, count) VALUES (?, ?, 0)').bind(user.id, day).run();
  const claimed = await db.prepare('UPDATE ai_usage SET count = count + 1 WHERE user_id = ? AND day = ? AND count < ?').bind(user.id, day, limit).run();
  if (!claimed.meta.changes) return fail(429, "Limite quotidienne d'utilisation de l'IA atteinte");
  const model = env.GEMINI_MODEL || 'gemini-flash-latest';
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
    body: JSON.stringify({
      contents: [{ parts: [{ text: buildPrompt(list) }, { inline_data: { mime_type: mime, data: image } }] }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0 }
    })
  });
  if (!response.ok) return fail(502, `IA indisponible (${response.status})`);
  const result = (await response.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
  return json({ text: result.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '' });
}

/** Suppression du compte à la demande de l'intéressé (RGPD art. 17) : e-mail à retaper, administrateurs exclus. */
async function deleteAccount(db: D1, env: Env, user: User, request: Request): Promise<Response> {
  const data = await body(request);
  if (!data || String(data.email ?? '').trim().toLowerCase() !== user.email) return fail(400, 'Retapez votre adresse e-mail pour confirmer');
  if (admins(env).includes(user.email)) return fail(403, 'Un compte administrateur ne se supprime pas ici');
  await db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(user.id).run();
  await db.prepare('DELETE FROM ai_usage WHERE user_id = ?').bind(user.id).run();
  await db.prepare('DELETE FROM login_codes WHERE email = ?').bind(user.email).run();
  await db.prepare('DELETE FROM users WHERE id = ?').bind(user.id).run();
  return json({ ok: true }, 200, { 'set-cookie': `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0` });
}

const TOPICS: Record<string, string> = { question: 'Question', invite: "Demande de code d'invitation", bug: 'Problème', autre: 'Autre' };
/** Anti-abus simple : 5 messages par heure et par adresse IP (mémoire de l'instance, suffisant contre un envoi répété). */
const contactLog = new Map<string, number[]>();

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
  if (!mailReady(env)) return json({ error: "L'envoi n'est pas encore activé", mailto: true }, 503);
  const ip = request.headers.get('cf-connecting-ip') ?? 'inconnu';
  const recent = (contactLog.get(ip) ?? []).filter((t) => now - t < 3_600_000);
  if (recent.length >= 5) return fail(429, 'Trop de messages, réessayez plus tard');
  contactLog.set(ip, [...recent, now]);
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      from: env.MAIL_FROM,
      to: [env.CONTACT_TO || 'contact@couyaya.com'],
      reply_to: email,
      subject: `[Couyaya] ${topic}`,
      text: `${name ? `De : ${name} <${email}>` : `De : ${email}`}\nSujet : ${topic}\n\n${message}`
    })
  });
  return response.ok ? json({ ok: true }) : json({ error: "L'envoi a échoué", mailto: true }, 502);
}

export async function handle(request: Request, env: Env, now = Date.now()): Promise<Response> {
  const path = new URL(request.url).pathname.replace(/\/+$/, '');
  const db = env.DB;
  if (path === '/api/status') return json({ accounts: !!db, gate: !!db && env.GATE === 'on', mail: mailReady(env) });
  if (path === '/api/contact') return contact(env, request, now);
  if (!db) return fail(503, 'Comptes non configurés');
  if (path === '/api/auth/request' || path === '/api/auth/verify') {
    if (request.method !== 'POST') return fail(405, 'Méthode non permise');
    const data = await body(request);
    if (!data) return fail(400, 'Requête invalide');
    return path.endsWith('request') ? requestCode(db, env, data, now) : verifyCode(db, env, data, now);
  }
  if (path === '/api/auth/direct') {
    if (request.method !== 'POST') return fail(405, 'Méthode non permise');
    const data = await body(request);
    return data ? direct(db, env, data, now) : fail(400, 'Requête invalide');
  }
  if (path === '/api/logout' && request.method === 'POST') {
    const token = cookieOf(request, COOKIE);
    if (token) await db.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256(token)).run();
    return json({ ok: true }, 200, { 'set-cookie': `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0` });
  }
  const user = await sessionUser(db, request, now);
  if (!user) return fail(401, 'Non connecté');
  if (path === '/api/me') return json({ email: user.email, ai: !!user.ai_enabled, admin: admins(env).includes(user.email) });
  if (path === '/api/account/delete' && request.method === 'POST') return deleteAccount(db, env, user, request);
  if (path === '/api/ai/diagnose' && request.method === 'POST') return diagnose(db, env, user, request, now);
  if (path.startsWith('/api/admin/')) return admin(db, env, user, path, request, now);
  return fail(404, 'Introuvable');
}
