/** Compte du parent (facultatif tant que le serveur n'est pas configuré). Les progrès des enfants restent sur l'appareil. */
export const FEATURE_FLAGS = ['weekly_email', 'cloud_backup', 'multi_device_sync', 'ai_explain', 'ai_generate', 'export_pdf', 'exclusive_skins', 'priority_support'] as const;
export type Features = { max_children: number } & Record<(typeof FEATURE_FLAGS)[number], boolean>;
export interface Me {
  email: string;
  ai: boolean;
  admin: boolean;
  products?: string[];
  plan?: string;
  planName?: string;
  priceNote?: string;
  features?: Features;
  quota?: { used: number; limit: number; percent: number; remainingCalls?: number; resetAt?: number; mail?: boolean };
}
const CACHE = 'couyaya.acct';
const GRACE = 30 * 86_400_000;

import { db } from './db';
import { type Product, inviteProducts, passProducts, savePass, SOFT_GATE } from './softGate';

export const account = $state({ passed: false, passes: [] as Product[], soft: false, ready: false, accounts: false, gate: false, mail: true, captcha: '', me: null as Me | null });

async function api<T>(path: string, data?: unknown, method?: string): Promise<{ ok: boolean; status: number; body: T & { error?: string } }> {
  const response = await fetch(path, {
    method: method ?? (data === undefined ? 'GET' : 'POST'),
    headers: { 'content-type': 'application/json' },
    body: data === undefined ? undefined : JSON.stringify(data),
    signal: AbortSignal.timeout(6000)
  });
  return { ok: response.ok, status: response.status, body: (await response.json().catch(() => ({}))) as T & { error?: string } };
}

/** Interroge le serveur ; hors connexion, un compte connu reste valable 30 jours, sinon l'application reste ouverte. */
export async function refresh() {
  try {
    const status = await api<{ accounts: boolean; gate: boolean; mail: boolean; captcha?: string }>('/api/status');
    if (!status.ok) throw new Error('status');
    account.accounts = !!status.body.accounts;
    account.gate = !!status.body.gate;
    account.mail = status.body.mail !== false;
    account.captcha = status.body.captcha ?? '';
    account.me = null;
    if (account.accounts) {
      const me = await api<Me>('/api/me');
      if (me.ok) account.me = me.body;
      else if (me.status >= 500) account.accounts = account.gate = false; // base non prête : on retombe sur le code d'invitation local
    }
    try {
      if (account.gate || account.accounts) localStorage.setItem(CACHE, JSON.stringify({ gate: account.gate, me: account.me, at: Date.now() }));
      else localStorage.removeItem(CACHE);
    } catch {
      /* stockage indisponible */
    }
  } catch {
    // Serveur injoignable (hors connexion) : on se fie à la dernière réponse connue.
    try {
      const cached = JSON.parse(localStorage.getItem(CACHE) ?? 'null') as { gate: boolean; me: Me | null; at: number } | null;
      if (cached && Date.now() - cached.at < GRACE) {
        account.accounts = true;
        account.gate = cached.gate;
        account.me = cached.me;
      } else {
        account.accounts = account.gate = false;
        account.me = null;
      }
    } catch {
      account.accounts = account.gate = false;
    }
  }
  // Portail provisoire : actif tant que le serveur n'impose pas le sien ; un appareil qui a déjà une famille (ou un code valide) passe.
  // Un appareil qui a déjà une famille a déjà utilisé Couyaya Learn : ce produit-là est ouvert (jamais le Code de la route).
  if ((await db.family.count().catch(() => 0)) > 0) savePass(['learn']);
  account.passes = passProducts();
  account.passed = account.passes.includes('learn');
  account.soft = SOFT_GATE && !account.gate;
  account.ready = true;
}

/** Entre avec un code d'invitation (portail provisoire). */
export async function useInvite(code: string, product: Product = 'learn'): Promise<'ok' | 'invalid' | 'product'> {
  const products = await inviteProducts(code);
  if (!products.length) return 'invalid';
  savePass(products);
  account.passes = passProducts();
  account.passed = account.passes.includes('learn');
  return products.includes(product) ? 'ok' : 'product';
}

/** Le visiteur peut-il utiliser ce produit ? Serveur actif : selon ses accès (sans information, ouvert) ; sinon selon le portail provisoire. */
export const hasProduct = (product: Product): boolean => {
  if (account.gate) return !!account.me && (account.me.products ? account.me.products.includes(product) : true);
  return !account.soft || account.passes.includes(product);
};

export const directLogin = async (email: string, invite: string, secret: string) => {
  const r = await api<Me>('/api/auth/direct', { email, invite, secret });
  if (r.ok) await refresh();
  return r;
};
export const requestCode = (email: string, invite: string, captcha = '') => api<{ code?: string }>('/api/auth/request', { email, invite, captcha });
export async function verifyCode(email: string, code: string, invite: string) {
  const r = await api<Me>('/api/auth/verify', { email, code, invite });
  if (r.ok) await refresh();
  return r;
}
export async function logout() {
  await api('/api/logout', {});
  await refresh();
}
export async function deleteAccount(email: string): Promise<string | null> {
  const r = await api('/api/account/delete', { email });
  if (!r.ok) return r.body.error ?? 'Erreur';
  await refresh();
  return null;
}
/** Services réservés au test privé : avis, sauvegarde chiffrée, rapport hebdomadaire. */
export const betaApi = {
  feedback: (rating: number, message: string, image?: string) => api('/api/feedback', { rating, message, image }),
  backupGet: () => api<{ data: string; updatedAt: number }>('/api/backup'),
  backupPut: (data: string) => api<{ updatedAt: number }>('/api/backup', { data }, 'PUT'),
  backupDelete: () => api('/api/backup', undefined, 'DELETE'),
  quotaMail: (quotaMail: boolean) => api('/api/me/prefs', { quotaMail }, 'PUT'),
  reportGet: () => api<{ weekly: boolean }>('/api/report'),
  reportPut: (weekly: boolean, summary?: unknown) => api<{ weekly: boolean }>('/api/report', { weekly, summary }, 'PUT')
};

export const adminApi = {
  session: () => api<Me>('/api/admin/session', {}),
  feedback: () => api<{ feedback: { id: number; created_at: number; email: string; rating: number; message: string; image: string | null }[] }>('/api/admin/feedback'),
  deleteFeedback: (id: number) => api('/api/admin/feedback/delete', { id }),
  overview: () => api<{ users: { id: number; email: string; invite_code?: string | null; created_at: number; ai_enabled: number; disabled: number; access?: { product: string; expires_at: number | null }[]; plan?: string; extra_tokens?: number; tokens_in?: number; tokens_out?: number }[]; invites: { code: string; note: string; max_uses: number; uses: number; products?: string; created_at?: number; sent_to?: string | null; sent_at?: number | null }[]; mail?: boolean; sync?: { budget: number; today: number; mode: string; families: number; days: { date: string; rows: number }[] } | null; plans?: { id: string; name: string; monthly_tokens: number; price_note?: string; public?: number; active?: number; stripe_price_id?: string | null; features?: string }[] }>('/api/admin/overview'),
  invites: (count: number, maxUses: number, note: string, products: string[]) => api<{ codes: string[] }>('/api/admin/invites', { count, maxUses, note, products }),
  access: (userId: number, product: string, enabled: boolean, days?: number) => api('/api/admin/users/access', { userId, product, enabled, days }),
  sendInvite: (code: string, to: string, lang: string, o: { preview?: boolean; force?: boolean } = {}) => api<{ subject: string; text: string; canSend?: boolean; ok?: boolean; marked?: boolean }>('/api/admin/invites/send', { code, to, lang, ...o }),
  requests: () => api<{ requests: { id: number; email: string; name: string; message: string; product: string; status: string; created_at: number; handled_at: number | null; invite_code: string | null }[]; mail: boolean; missing?: boolean }>('/api/admin/requests'),
  approveRequest: (id: number, products: string[], lang: string) => api<{ code?: string }>('/api/admin/requests/approve', { id, products, lang }),
  rejectRequest: (id: number, mail: boolean, lang: string) => api('/api/admin/requests/reject', { id, mail, lang }),
  ai: (userId: number, enabled: boolean) => api('/api/admin/users/ai', { userId, enabled }),
  savePlan: (p: { id: string; name: string; monthlyTokens: number; priceNote: string; public: boolean; active: boolean; stripePriceId: string; features: Features }) => api('/api/admin/plans', p),
  plan: (userId: number, plan: string, extra: number) => api('/api/admin/users/plan', { userId, plan, extra }),
  disable: (userId: number, disabled: boolean) => api('/api/admin/users/disable', { userId, disabled })
};
