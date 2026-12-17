<script lang="ts">
  import { onMount } from 'svelte';
  import { adminApi, account, directLogin, refresh, FEATURE_FLAGS, type Features } from '$lib/account.svelte';
  import { t } from '$lib/i18n';

  type Overview = Awaited<ReturnType<typeof adminApi.overview>>['body'];
  let data = $state<Overview>();
  let fresh = $state<string[]>([]);
  let count = $state(1);
  let maxUses = $state(1);
  let note = $state('');
  let wantLearn = $state(true);
  let wantCode = $state(true);
  const PRODUCT_NAMES: Record<string, string> = { learn: 'Learn', code: 'Code' };
  const productsLabel = (raw?: string) => (raw ?? 'learn,code').split(',').map((p) => PRODUCT_NAMES[p] ?? p).join(' + ');
  let error = $state('');
  type Tab = 'users' | 'requests' | 'invites' | 'ai' | 'feedback' | 'plans';
  let tab = $state<Tab>('users');
  let search = $state('');
  let copied = $state('');
  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      copied = text;
      setTimeout(() => (copied = ''), 1500);
    } catch {
      /* presse-papiers indisponible */
    }
  }

  async function load() {
    const r = await adminApi.overview();
    if (r.ok) data = r.body;
    else error = r.body.error ?? String(r.status);
  }
  type Fb = Awaited<ReturnType<typeof adminApi.feedback>>['body']['feedback'];
  let feedback = $state<Fb>([]);
  type Req = Awaited<ReturnType<typeof adminApi.requests>>['body'];
  let reqs = $state<Req>({ requests: [], mail: false });
  let reqChoice = $state<Record<number, { learn: boolean; code: boolean; lang: string }>>({});
  let reqBusy = $state(0);
  let reqMsg = $state('');
  const pending = $derived(reqs.requests.filter((r) => r.status === 'pending'));
  async function loadRequests() {
    const r = await adminApi.requests();
    if (!r.ok) return;
    reqs = r.body;
    for (const q of r.body.requests) reqChoice[q.id] ??= { learn: q.product !== 'code', code: q.product === 'code', lang: 'fr' };
  }
  async function approve(q: Req['requests'][number]) {
    const c = reqChoice[q.id];
    const products = [c.learn && 'learn', c.code && 'code'].filter(Boolean) as string[];
    if (!products.length || !confirm(`Créer un code (${products.join(' + ')}) et l'envoyer à ${q.email} depuis contact@couyaya.com ?`)) return;
    reqBusy = q.id;
    const r = await adminApi.approveRequest(q.id, products, c.lang);
    reqBusy = 0;
    reqMsg = r.ok ? `✅ Code ${r.body.code} envoyé à ${q.email}.` : (r.body.error ?? String(r.status));
    await Promise.all([loadRequests(), load()]);
  }
  async function reject(q: Req['requests'][number]) {
    const withMail = confirm(`Refuser la demande de ${q.email}.\n\nOK = envoyer aussi un e-mail de refus poli ; Annuler = refuser sans e-mail.`);
    reqBusy = q.id;
    const r = await adminApi.rejectRequest(q.id, withMail, reqChoice[q.id].lang);
    reqBusy = 0;
    reqMsg = r.ok ? `Demande de ${q.email} refusée${withMail ? ' (e-mail envoyé)' : ''}.` : (r.body.error ?? String(r.status));
    await loadRequests();
  }
  async function loadFeedback() {
    const r = await adminApi.feedback();
    if (r.ok) feedback = r.body.feedback;
  }
  let checking = $state(true);
  let adminEmail = $state('');
  let adminSecret = $state('');
  let loginError = $state('');
  async function start() {
    if (!account.me?.admin) {
      await refresh();
      if (!account.me?.admin) {
        // Cloudflare Access a déjà vérifié l'e-mail : le serveur échange son jeton contre une session.
        const r = await adminApi.session().catch(() => null);
        if (r?.ok) await refresh();
      }
    }
    checking = false;
    if (account.me?.admin) {
      void load();
      void loadFeedback();
      void loadRequests();
    }
  }
  async function passLogin(e: SubmitEvent) {
    e.preventDefault();
    loginError = '';
    const r = await directLogin(adminEmail, '', adminSecret).catch(() => null);
    if (r?.ok) void start();
    else loginError = r?.body.error ?? 'Connexion impossible.';
  }
  onMount(() => void start());

  async function create() {
    const r = await adminApi.invites(count, maxUses, note, [wantLearn && 'learn', wantCode && 'code'].filter(Boolean) as string[]);
    if (r.ok) {
      fresh = r.body.codes;
      await load();
    } else error = r.body.error ?? '';
  }
  const noFeatures = (): Features => ({ max_children: 1, weekly_email: false, cloud_backup: false, multi_device_sync: false, ai_explain: false, ai_generate: false, export_pdf: false, exclusive_skins: false, priority_support: false });
  let np = $state({ id: '', name: '', monthlyTokens: 100000, priceNote: '', public: false, active: true, stripePriceId: '', features: noFeatures() });
  const parseFeatures = (raw?: string): Features => {
    try {
      return { ...noFeatures(), ...JSON.parse(raw ?? '{}') };
    } catch {
      return noFeatures();
    }
  };
  async function savePlan(p: typeof np) {
    error = '';
    const r = await adminApi.savePlan(p);
    if (!r.ok) error = r.body.error ?? String(r.status);
    else await load();
    return r.ok;
  }
  const date = (at: number) => new Date(at).toLocaleDateString('fr-FR');
  const aiOn = $derived((data?.users ?? []).filter((u) => u.ai_enabled).length);
  let aiOnly = $state(false);
  const aiUsers = $derived((data?.users ?? []).filter((u) => (!aiOnly || u.ai_enabled) && u.email.toLowerCase().includes(search.trim().toLowerCase())));
  const planName = (id?: string) => data?.plans?.find((p) => p.id === id)?.name ?? id ?? '—';
  async function toggleAccess(u: { id: number; email: string }, allowed: boolean, input: HTMLInputElement) {
    if (!allowed && !confirm(`Bloquer l'accès de ${u.email} ? Cette personne ne pourra plus se connecter.`)) {
      input.checked = true;
      return;
    }
    await adminApi.disable(u.id, !allowed);
    await load();
  }

  // Envoi d'une invitation : aperçu, puis envoi (Resend) ou ouverture de la messagerie.
  let mailFor = $state('');
  let mailTo = $state('');
  let mailLang = $state('fr');
  let mailPreview = $state<{ subject: string; text: string; canSend?: boolean }>();
  let mailBusy = $state(false);
  let mailMsg = $state('');
  function openMail(code: string) {
    mailFor = code;
    mailTo = '';
    mailLang = 'fr';
    mailPreview = undefined;
    mailMsg = '';
  }
  async function previewMail() {
    mailMsg = '';
    const r = await adminApi.sendInvite(mailFor, mailTo, mailLang, { preview: true });
    if (r.ok) mailPreview = r.body;
    else mailMsg = r.body.error ?? String(r.status);
  }
  async function sendMail(force = false) {
    mailBusy = true;
    mailMsg = '';
    const r = await adminApi.sendInvite(mailFor, mailTo, mailLang, { force });
    mailBusy = false;
    if (r.status === 409 && confirm(`${r.body.error}. Envoyer quand même à ${mailTo} ?`)) return sendMail(true);
    if (r.ok) {
      mailMsg = r.body.marked === false ? `✅ Envoyé à ${mailTo}. ⚠️ Appliquez la migration 0008 pour que l'envoi soit mémorisé.` : `✅ Envoyé à ${mailTo}.`;
      mailPreview = undefined;
      await load();
    } else if (r.status !== 409) mailMsg = r.body.error ?? String(r.status);
  }
  const mailto = $derived(mailPreview ? `mailto:${encodeURIComponent(mailTo)}?subject=${encodeURIComponent(mailPreview.subject)}&body=${encodeURIComponent(mailPreview.text)}` : '');
  const users = $derived((data?.users ?? []).filter((u) => u.email.toLowerCase().includes(search.trim().toLowerCase())));
  const free = $derived((data?.invites ?? []).filter((i) => i.uses < i.max_uses));
  const sentCount = $derived(free.filter((i) => i.sent_at).length);
  const byCode = $derived.by(() => {
    const m = new Map<string, { email: string; created_at: number }[]>();
    for (const u of data?.users ?? []) if (u.invite_code) m.set(u.invite_code, [...(m.get(u.invite_code) ?? []), u]);
    return m;
  });
  const usedBy = (code: string) => (byCode.get(code) ?? []).map((u) => `${u.email} (${date(u.created_at)})`).join(', ') || '—';
  const usesOf = (code?: string | null) => data?.invites.find((i) => i.code === code)?.uses ?? 0;
  const used = $derived((data?.invites ?? []).filter((i) => i.uses >= i.max_uses));
  const tokens = $derived((data?.users ?? []).reduce((n, u) => n + (u.tokens_in ?? 0) + (u.tokens_out ?? 0), 0));
</script>

<p><a href="/parent">← {t('p.title')}</a></p>
<h1>🛠️ Administration</h1>
{#if checking}
  <p>…</p>
{:else if !account.me?.admin}
  <p class="notice">Accès refusé : cette page est réservée aux administrateurs.</p>
  <details>
    <summary>Connexion de secours (phrase secrète)</summary>
    <form class="row" onsubmit={passLogin}>
      <label>E-mail <input type="email" bind:value={adminEmail} required autocomplete="email" /></label>
      <label>Phrase secrète <input type="password" bind:value={adminSecret} required autocomplete="current-password" /></label>
      <button class="primary">Entrer</button>
    </form>
    {#if loginError}<p class="notice" role="alert">{loginError}</p>{/if}
  </details>
{:else}
  {#if error}<p class="notice" role="alert">{error}</p>{/if}

  <div class="stats">
    <div><strong>{data?.users.length ?? '…'}</strong><span>comptes</span><small>dont {aiOn} avec l'IA</small></div>
    <div><strong>{free.length}</strong><span>codes disponibles</span><small>{sentCount} déjà envoyé{sentCount > 1 ? 's' : ''}</small></div>
    <div><strong>{feedback.length}</strong><span>avis reçus</span></div>
    <div><strong>{tokens.toLocaleString('fr-FR')}</strong><span>jetons IA ce mois</span></div>
    {#if data?.sync}
      <div><strong>{Math.round((data.sync.today / data.sync.budget) * 100)} %</strong><span>quota sync du jour</span><small>{data.sync.today.toLocaleString('fr-FR')} / {data.sync.budget.toLocaleString('fr-FR')} lignes · {data.sync.families} famille(s) · {data.sync.mode === 'ok' ? 'normal' : data.sync.mode === 'slow' ? 'ralenti' : 'en pause'}</small></div>
    {/if}
  </div>

  {#if data?.sync?.days.length}
    <details class="small">
      <summary>Synchronisation : lignes D1 écrites par jour (UTC) — budget {data.sync.budget.toLocaleString('fr-FR')}, ralenti à 70 %, pause à 90 %</summary>
      <ul>{#each data.sync.days as d (d.date)}<li>{d.date} : {d.rows.toLocaleString('fr-FR')}</li>{/each}</ul>
    </details>
  {/if}

  <nav class="tabs" aria-label="Sections">
    <button class:on={tab === 'users'} onclick={() => (tab = 'users')}>👥 Comptes</button>
    <button class:on={tab === 'requests'} onclick={() => (tab = 'requests')}>📨 Demandes{pending.length ? ` (${pending.length})` : ''}</button>
    <button class:on={tab === 'invites'} onclick={() => (tab = 'invites')}>🎟️ Invitations</button>
    <button class:on={tab === 'ai'} onclick={() => (tab = 'ai')}>🤖 IA</button>
    <button class:on={tab === 'feedback'} onclick={() => (tab = 'feedback')}>💬 Avis ({feedback.length})</button>
    <button class:on={tab === 'plans'} onclick={() => (tab = 'plans')}>⚙️ Forfaits</button>
  </nav>

  {#if tab === 'users'}
    <section class="card">
      <h2>Comptes</h2>
      <input class="search" type="search" placeholder="Chercher un e-mail…" bind:value={search} aria-label="Chercher un compte" />
      {#if data}
        <div class="scroll">
          <table>
            <thead><tr><th>E-mail</th><th>Inscrit le</th><th>Forfait</th><th>Produits</th><th>Accès</th><th>IA</th></tr></thead>
            <tbody>
              {#each users as u (u.id)}
                <tr class:off={!!u.disabled}>
                  <td><strong>{u.email}</strong>{#if u.disabled} <span class="badge bad">bloqué</span>{/if}</td>
                  <td>{date(u.created_at)}</td>
                  <td>
                    {#if data.plans?.length}
                      <select aria-label="Forfait de {u.email}" value={u.plan} onchange={async (e) => { await adminApi.plan(u.id, e.currentTarget.value, u.extra_tokens ?? 0); await load(); }}>
                        {#each data.plans.filter((p) => p.active !== 0 || p.id === u.plan) as p (p.id)}<option value={p.id}>{p.name}</option>{/each}
                      </select>
                    {:else}—{/if}
                  </td>
                  <td>
                    {#if u.access}
                      {#each ['learn', 'code'] as p (p)}
                        {@const a = u.access.find((x) => x.product === p)}
                        <label class="sw" title={a?.expires_at ? `jusqu'au ${date(a.expires_at)}` : ''}><input type="checkbox" checked={!!a} onchange={async (e) => { await adminApi.access(u.id, p, e.currentTarget.checked); await load(); }} /> {PRODUCT_NAMES[p]}{#if a?.expires_at} ⏳{/if}</label>{' '}
                      {/each}
                    {:else}<span class="small">(migration 0009)</span>{/if}
                  </td>
                  <td><label class="sw"><input type="checkbox" checked={!u.disabled} onchange={(e) => toggleAccess(u, e.currentTarget.checked, e.currentTarget)} /> {u.disabled ? 'non' : 'oui'}</label></td>
                  <td><label class="sw"><input type="checkbox" checked={!!u.ai_enabled} onchange={async (e) => { await adminApi.ai(u.id, e.currentTarget.checked); await load(); }} /> {u.ai_enabled ? 'oui' : 'non'}</label></td>
                </tr>
              {:else}
                <tr><td colspan="6" class="small">Aucun compte{search ? ' ne correspond' : ''}.</td></tr>
              {/each}
            </tbody>
          </table>
        </div>
      {/if}
    </section>
  {:else if tab === 'requests'}
    <section class="card">
      <h2>Demandes de code d'invitation</h2>
      {#if reqs.missing}<p class="notice">Migration 0011 manquante : les demandes ne sont pas encore enregistrées.</p>{/if}
      {#if !reqs.mail}<p class="notice">Resend n'est pas configuré : l'envoi automatique est indisponible.</p>{/if}
      {#if reqMsg}<p class="notice" role="status">{reqMsg}</p>{/if}
      <div class="scroll">
        <table>
          <thead><tr><th>Date</th><th>De</th><th>Message</th><th>Produits</th><th>Langue</th><th></th></tr></thead>
          <tbody>
            {#each reqs.requests as q (q.id)}
              <tr>
                <td>{date(q.created_at)}</td>
                <td><strong>{q.email}</strong>{#if q.name}<br /><small>{q.name}</small>{/if}</td>
                <td class="msg">{q.message}</td>
                {#if q.status === 'pending' && reqChoice[q.id]}
                  <td>
                    <label class="sw"><input type="checkbox" bind:checked={reqChoice[q.id].learn} /> Learn</label>
                    <label class="sw"><input type="checkbox" bind:checked={reqChoice[q.id].code} /> Code</label>
                  </td>
                  <td><select bind:value={reqChoice[q.id].lang} aria-label="Langue de l'e-mail"><option value="fr">Français</option><option value="en">English</option><option value="zh">中文</option></select></td>
                  <td>
                    <button class="primary" disabled={reqBusy === q.id || !reqs.mail || (!reqChoice[q.id].learn && !reqChoice[q.id].code)} onclick={() => approve(q)}>{reqBusy === q.id ? '…' : 'Approuver et envoyer'}</button>
                    <button disabled={reqBusy === q.id} onclick={() => reject(q)}>Refuser</button>
                  </td>
                {:else}
                  <td colspan="3">
                    {#if q.status === 'sent'}{#if usesOf(q.invite_code) > 0}<span class="badge ok">inscrit ✓</span>{:else}<span class="badge">envoyé, pas encore utilisé</span>{/if} <span class="code">{q.invite_code}</span>{:else}<span class="badge bad">refusé</span>{/if}
                    {#if q.handled_at}<small>{date(q.handled_at)}</small>{/if}
                  </td>
                {/if}
              </tr>
            {:else}
              <tr><td colspan="6" class="small">Aucune demande.</td></tr>
            {/each}
          </tbody>
        </table>
      </div>
    </section>

  {:else if tab === 'invites'}
    <section class="card">
      <h2>Créer des codes</h2>
      <form class="row" onsubmit={(e) => (e.preventDefault(), create())}>
        <label>Nombre <input type="number" min="1" max="20" bind:value={count} /></label>
        <label>Utilisations par code <input type="number" min="1" max="100" bind:value={maxUses} /></label>
        <label>Pour qui ? <input bind:value={note} maxlength="80" placeholder="ex. famille Martin" /></label>
        <fieldset class="products"><legend>Ouvre</legend>
          <label class="sw"><input type="checkbox" bind:checked={wantLearn} /> Couyaya Learn</label>
          <label class="sw"><input type="checkbox" bind:checked={wantCode} /> Code de la route</label>
        </fieldset>
        <button class="primary" disabled={!wantLearn && !wantCode}>Créer</button>
      </form>
      {#if fresh.length}
        <div class="fresh">
          <p><strong>Nouveaux codes</strong> <button onclick={() => copy(fresh.join('\n'))}>{copied === fresh.join('\n') ? '✓ Copié' : 'Tout copier'}</button></p>
          <p>{#each fresh as c (c)}<button class="code" onclick={() => copy(c)}>{c} {copied === c ? '✓' : '📋'}</button>{' '}{/each}</p>
        </div>
      {/if}
    </section>

    {#if mailFor}
      <section class="card mail" aria-label="Envoyer l'invitation">
        <h2>✉️ Envoyer le code <span class="code">{mailFor}</span></h2>
        <div class="row">
          <label>E-mail du destinataire <input type="email" bind:value={mailTo} placeholder="parent@exemple.fr" autocomplete="off" /></label>
          <label>Langue
            <select bind:value={mailLang} onchange={() => (mailPreview = undefined)}>
              <option value="fr">Français</option><option value="en">English</option><option value="zh">中文</option>
            </select>
          </label>
          <button class="primary" disabled={!mailTo.includes('@')} onclick={previewMail}>Voir l'aperçu</button>
          <button onclick={() => (mailFor = '')}>Fermer</button>
        </div>
        {#if mailPreview}
          <p class="small">À : <strong>{mailTo}</strong> · Objet : <strong>{mailPreview.subject}</strong></p>
          <pre class="preview">{mailPreview.text}</pre>
          <p>
            {#if mailPreview.canSend}
              <button class="primary" disabled={mailBusy} onclick={() => sendMail()}>{mailBusy ? 'Envoi…' : 'Envoyer maintenant'}</button>
            {:else}
              <button class="primary" onclick={() => (location.href = mailto)}>Ouvrir dans ma messagerie</button>
              <span class="small">L'envoi automatique n'est pas configuré (Resend) : le message s'ouvre déjà rédigé.</span>
            {/if}
          </p>
        {/if}
        {#if mailMsg}<p class="notice" role="status">{mailMsg}</p>{/if}
      </section>
    {/if}

    <section class="card">
      <h2>Codes disponibles ({free.length})</h2>
      <div class="scroll">
        <table>
          <thead><tr><th>Code</th><th>Ouvre</th><th>Pour</th><th>Utilisé</th><th>Par</th><th>Envoyé</th><th></th></tr></thead>
          <tbody>
            {#each free as i (i.code)}
              <tr>
                <td><button class="code" onclick={() => copy(i.code)}>{i.code} {copied === i.code ? '✓' : '📋'}</button></td>
                <td><span class="badge ok">{productsLabel(i.products)}</span></td>
                <td>{i.note || '—'}</td>
                <td>{i.uses}/{i.max_uses}</td>
                <td class="small">{usedBy(i.code)}</td>
                <td>{#if i.sent_at}<span class="badge ok">✓ {i.sent_to} · {date(i.sent_at)}</span>{:else}<span class="small">non</span>{/if}</td>
                <td><button onclick={() => openMail(i.code)}>✉️ {i.sent_at ? 'Renvoyer' : 'Envoyer'}</button></td>
              </tr>
            {:else}
              <tr><td colspan="7" class="small">Aucun code disponible : créez-en ci-dessus.</td></tr>
            {/each}
          </tbody>
        </table>
      </div>
      {#if used.length}
        <details>
          <summary>Déjà utilisés ({used.length})</summary>
          <div class="scroll">
            <table class="gone">
              <tbody>{#each used as i (i.code)}<tr><td class="code">{i.code}</td><td>{productsLabel(i.products)}</td><td>{i.note || '—'}</td><td>{i.uses}/{i.max_uses}</td><td class="small">{usedBy(i.code)}</td></tr>{/each}</tbody>
            </table>
          </div>
        </details>
      {/if}
    </section>
  {:else if tab === 'ai'}
    <section class="card">
      <h2>IA (analyse des devoirs)</h2>
      <p class="small">Activez l'IA compte par compte. Le quota mensuel dépend du forfait ; les jetons bonus s'ajoutent.</p>
      <div class="row">
        <input class="search" type="search" placeholder="Chercher un e-mail…" bind:value={search} aria-label="Chercher un compte" />
        <label class="sw"><input type="checkbox" bind:checked={aiOnly} /> Seulement ceux qui ont l'IA</label>
      </div>
      {#if data}
        <div class="scroll">
          <table>
            <thead><tr><th>E-mail</th><th>IA</th><th>Forfait</th><th>Utilisation ce mois</th><th>Jetons bonus</th></tr></thead>
            <tbody>
              {#each aiUsers as u (u.id)}
                {@const spent = (u.tokens_in ?? 0) + (u.tokens_out ?? 0)}
                {@const limit = (data.plans?.find((p) => p.id === u.plan)?.monthly_tokens ?? 0) + (u.extra_tokens ?? 0)}
                {@const pct = limit ? Math.round((spent / limit) * 100) : spent ? 100 : 0}
                <tr class:off={!!u.disabled}>
                  <td><strong>{u.email}</strong></td>
                  <td><label class="sw"><input type="checkbox" checked={!!u.ai_enabled} onchange={async (e) => { await adminApi.ai(u.id, e.currentTarget.checked); await load(); }} /> {u.ai_enabled ? 'oui' : 'non'}</label></td>
                  <td>{planName(u.plan)}</td>
                  <td>
                    {#if u.ai_enabled}
                      <progress max="100" value={Math.min(100, pct)} class:warn={pct >= 80}></progress>
                      <span class="small">{spent.toLocaleString('fr-FR')}{limit ? ` / ${limit.toLocaleString('fr-FR')}` : ''}{#if pct >= 100} · <strong class="bad">limite atteinte</strong>{:else if pct >= 80} · <strong class="warn">≥ 80 %</strong>{/if}</span>
                    {:else}<span class="small">—</span>{/if}
                  </td>
                  <td>
                    {#if data.plans?.length}<input class="num" type="number" min="0" step="10000" value={u.extra_tokens ?? 0} aria-label="Jetons bonus de {u.email}" onchange={async (e) => { await adminApi.plan(u.id, u.plan ?? 'beta', Number(e.currentTarget.value) || 0); await load(); }} />{:else}—{/if}
                  </td>
                </tr>
              {:else}
                <tr><td colspan="5" class="small">Aucun compte.</td></tr>
              {/each}
            </tbody>
          </table>
        </div>
      {/if}
    </section>
  {:else if tab === 'feedback'}
    <section class="card">
      <h2>Avis des testeurs</h2>
      {#each feedback as f (f.id)}
        <article class="fb">
          <p><strong class="stars">{'★'.repeat(f.rating)}{'☆'.repeat(5 - f.rating)}</strong> · {f.email || 'anonyme'} · <span class="small">{new Date(f.created_at).toLocaleString('fr-FR')}</span>
            <button onclick={async () => { if (confirm('Supprimer cet avis ?')) { await adminApi.deleteFeedback(f.id); await loadFeedback(); } }}>Supprimer</button></p>
          {#if f.message}<p class="msg">{f.message}</p>{/if}
          {#if f.image}<img src={f.image} alt="Capture jointe" width="240" />{/if}
        </article>
      {:else}
        <p>Aucun avis pour l'instant.</p>
      {/each}
    </section>
  {:else}
    <section class="card">
      <p class="small">Les modifications s'appliquent tout de suite. Un forfait désactivé ne peut plus être attribué ; les comptes qui l'ont déjà le gardent. « Public » = à montrer aux parents plus tard.</p>
      {#if data?.plans?.length}
        {#each data.plans as p (p.id)}
          {@const row = { id: p.id, name: p.name, monthlyTokens: p.monthly_tokens, priceNote: p.price_note ?? '', public: !!p.public, active: p.active !== 0, stripePriceId: p.stripe_price_id ?? '', features: parseFeatures(p.features) }}
          <details class="plan">
            <summary><strong>{p.name}</strong> <span class="small">({p.id}) · {p.monthly_tokens.toLocaleString('fr-FR')} jetons/mois{p.price_note ? ` · ${p.price_note}` : ''}{p.active === 0 ? ' · désactivé' : ''}</span></summary>
            <div class="form">
              <label>Nom <input bind:value={row.name} /></label>
              <label>Jetons par mois <input type="number" min="0" step="10000" bind:value={row.monthlyTokens} /></label>
              <label>Prix (texte) <input bind:value={row.priceNote} placeholder="ex. 4,99 €/mois" /></label>
              <label>Stripe price id <input bind:value={row.stripePriceId} placeholder="price_…" /></label>
              <label>Enfants max <input type="number" min="1" max="99" bind:value={row.features.max_children} /></label>
              <p class="flags">
                <label><input type="checkbox" bind:checked={row.public} /> public</label>
                <label><input type="checkbox" bind:checked={row.active} /> actif</label>
                {#each FEATURE_FLAGS as k (k)}<label><input type="checkbox" bind:checked={row.features[k]} /> {k}</label>{/each}
              </p>
              <button class="primary" onclick={() => savePlan(row)}>Enregistrer</button>
            </div>
          </details>
        {/each}
        <details class="plan">
          <summary><strong>➕ Nouveau forfait</strong></summary>
          <div class="form">
            <label>Identifiant <input placeholder="ex. famille" bind:value={np.id} /></label>
            <label>Nom <input bind:value={np.name} /></label>
            <label>Jetons par mois <input type="number" min="0" step="10000" bind:value={np.monthlyTokens} /></label>
            <label>Prix (texte) <input bind:value={np.priceNote} /></label>
            <label>Enfants max <input type="number" min="1" max="99" bind:value={np.features.max_children} /></label>
            <p class="flags">
              <label><input type="checkbox" bind:checked={np.public} /> public</label>
              {#each FEATURE_FLAGS as k (k)}<label><input type="checkbox" bind:checked={np.features[k]} /> {k}</label>{/each}
            </p>
            <button class="primary" onclick={async () => { if (await savePlan(np)) np = { ...np, id: '', name: '', priceNote: '', features: noFeatures() }; }}>Créer</button>
          </div>
        </details>
      {:else}
        <p class="small">Appliquez d'abord les migrations 0004 et 0005.</p>
      {/if}
    </section>
  {/if}
{/if}
<style>
  .msg { max-width: 22rem; white-space: pre-wrap; overflow-wrap: anywhere; }
  .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr)); gap: 0.6rem; margin: 0.6rem 0 1rem; }
  .stats div { background: #fff; border: 2px solid var(--line); border-radius: 0.8rem; padding: 0.6rem 0.8rem; display: grid; }
  .stats strong { font-size: 1.7rem; line-height: 1.1; }
  .stats span { font-size: 0.9rem; }
  .stats small { opacity: 0.65; }
  .tabs { display: flex; flex-wrap: wrap; gap: 0.4rem; margin-bottom: 0.8rem; }
  .tabs button { border-radius: 2rem; padding: 0.5rem 1rem; }
  .tabs button.on { background: #1e7a5a; color: #fff; }
  h2 { margin: 0 0 0.6rem; font-size: 1.1rem; }
  .search { width: 100%; max-width: 26rem; margin-bottom: 0.8rem; }
  .scroll { overflow-x: auto; }
  table { width: 100%; border-collapse: collapse; }
  th { text-align: left; font-size: 0.8rem; text-transform: uppercase; letter-spacing: 0.03em; opacity: 0.65; padding: 0.4rem 0.6rem; border-bottom: 2px solid var(--line); white-space: nowrap; }
  td { padding: 0.5rem 0.6rem; border-bottom: 1px solid var(--line); vertical-align: middle; }
  tr.off td { opacity: 0.55; }
  table.gone { opacity: 0.6; }
  .sw { display: inline-flex; gap: 0.35rem; align-items: center; white-space: nowrap; }
  .num { width: 7rem; }
  progress { width: 9rem; height: 0.7rem; vertical-align: middle; }
  .bad { color: #b00020; }
  .warn { color: #a15c00; }
  .badge { font-size: 0.8rem; padding: 0.1rem 0.5rem; border-radius: 1rem; background: #fde8e8; }
  .badge.ok { background: #e3f6ec; color: #14573f; }
  .fresh { background: #eefaf3; border-radius: 0.8rem; padding: 0.6rem 0.9rem; margin-top: 0.8rem; }
  .mail { border: 2px solid #1e7a5a; }
  .preview { white-space: pre-wrap; background: #f7f7f2; border: 1px solid var(--line); border-radius: 0.6rem; padding: 0.7rem; max-height: 18rem; overflow: auto; font-family: inherit; }
  .code { font-family: ui-monospace, monospace; font-weight: 700; letter-spacing: 0.04em; }
  .plan { border-top: 2px solid var(--line); padding: 0.6rem 0; }
  .form { display: grid; grid-template-columns: repeat(auto-fit, minmax(13rem, 1fr)); gap: 0.6rem; margin-top: 0.6rem; align-items: end; }
  .form label { display: grid; gap: 0.2rem; }
  .flags { grid-column: 1 / -1; display: flex; flex-wrap: wrap; gap: 0.8rem; margin: 0; }
  .flags label { display: inline-flex; gap: 0.3rem; }
  .fb { border-top: 2px solid var(--line); padding-top: 0.5rem; }
  .stars { color: #c98a00; }
  .msg { white-space: pre-wrap; }
</style>
