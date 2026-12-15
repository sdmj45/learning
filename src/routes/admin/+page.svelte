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
  let error = $state('');
  type Tab = 'users' | 'invites' | 'feedback' | 'plans';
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
    const r = await adminApi.invites(count, maxUses, note);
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
  const users = $derived((data?.users ?? []).filter((u) => u.email.toLowerCase().includes(search.trim().toLowerCase())));
  const free = $derived((data?.invites ?? []).filter((i) => i.uses < i.max_uses));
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
    <div><strong>{data?.users.length ?? '…'}</strong><span>comptes</span></div>
    <div><strong>{free.length}</strong><span>codes disponibles</span></div>
    <div><strong>{feedback.length}</strong><span>avis</span></div>
    <div><strong>{tokens.toLocaleString('fr-FR')}</strong><span>jetons IA ce mois</span></div>
  </div>

  <nav class="tabs" aria-label="Sections">
    <button class:on={tab === 'users'} onclick={() => (tab = 'users')}>👥 Comptes</button>
    <button class:on={tab === 'invites'} onclick={() => (tab = 'invites')}>🎟️ Invitations</button>
    <button class:on={tab === 'feedback'} onclick={() => (tab = 'feedback')}>💬 Avis ({feedback.length})</button>
    <button class:on={tab === 'plans'} onclick={() => (tab = 'plans')}>⚙️ Forfaits</button>
  </nav>

  {#if tab === 'users'}
    <section class="card">
      <input class="search" type="search" placeholder="Chercher un e-mail…" bind:value={search} aria-label="Chercher un compte" />
      {#if data}
        {#each users as u (u.id)}
          {@const spent = (u.tokens_in ?? 0) + (u.tokens_out ?? 0)}
          {@const limit = (data.plans?.find((p) => p.id === u.plan)?.monthly_tokens ?? 0) + (u.extra_tokens ?? 0)}
          {@const pct = limit ? Math.round((spent / limit) * 100) : spent ? 100 : 0}
          <article class="user" class:off={!!u.disabled}>
            <div class="top">
              <strong>{u.email}</strong>
              <span class="small">depuis le {date(u.created_at)}</span>
              {#if u.disabled}<span class="badge bad">bloqué</span>{/if}
            </div>
            <div class="controls">
              <label class="sw"><input type="checkbox" checked={!u.disabled} onchange={async (e) => { await adminApi.disable(u.id, !e.currentTarget.checked); await load(); }} /> Accès</label>
              <label class="sw"><input type="checkbox" checked={!!u.ai_enabled} onchange={async (e) => { await adminApi.ai(u.id, e.currentTarget.checked); await load(); }} /> IA</label>
              {#if data.plans?.length}
                <label>Forfait
                  <select aria-label="Forfait" value={u.plan} onchange={async (e) => { await adminApi.plan(u.id, e.currentTarget.value, u.extra_tokens ?? 0); await load(); }}>
                    {#each data.plans.filter((p) => p.active !== 0 || p.id === u.plan) as p (p.id)}<option value={p.id}>{p.name}</option>{/each}
                  </select>
                </label>
              {/if}
            </div>
            {#if u.ai_enabled}
              <div class="usage">
                <progress max="100" value={Math.min(100, pct)} class:warn={pct >= 80}></progress>
                <span class="small">{spent.toLocaleString('fr-FR')}{limit ? ` / ${limit.toLocaleString('fr-FR')}` : ''} jetons{#if pct >= 100} · <strong class="bad">⛔ limite atteinte</strong>{:else if pct >= 80} · <strong class="warn">⚠️ {pct} %</strong>{/if}</span>
                {#if data.plans?.length}
                  <details class="small">
                    <summary>Jetons bonus ({(u.extra_tokens ?? 0).toLocaleString('fr-FR')})</summary>
                    <input type="number" min="0" step="10000" value={u.extra_tokens ?? 0} aria-label="Jetons bonus" onchange={async (e) => { await adminApi.plan(u.id, u.plan ?? 'beta', Number(e.currentTarget.value) || 0); await load(); }} />
                  </details>
                {/if}
              </div>
            {/if}
          </article>
        {:else}
          <p class="small">Aucun compte{search ? ' ne correspond' : ''}.</p>
        {/each}
      {/if}
    </section>
  {:else if tab === 'invites'}
    <section class="card">
      <h2>Créer des codes</h2>
      <form class="row" onsubmit={(e) => (e.preventDefault(), create())}>
        <label>Nombre <input type="number" min="1" max="20" bind:value={count} /></label>
        <label>Utilisations par code <input type="number" min="1" max="100" bind:value={maxUses} /></label>
        <label>Pour qui ? <input bind:value={note} maxlength="80" placeholder="ex. famille Martin" /></label>
        <button class="primary">Créer</button>
      </form>
      {#if fresh.length}
        <div class="fresh">
          <p><strong>Nouveaux codes</strong> <button onclick={() => copy(fresh.join('\n'))}>{copied === fresh.join('\n') ? '✓ Copié' : 'Tout copier'}</button></p>
          <p>{#each fresh as c (c)}<button class="code" onclick={() => copy(c)}>{c} {copied === c ? '✓' : '📋'}</button>{' '}{/each}</p>
        </div>
      {/if}
    </section>
    <section class="card">
      <h2>Disponibles ({free.length})</h2>
      {#each free as i (i.code)}
        <div class="line"><button class="code" onclick={() => copy(i.code)}>{i.code} {copied === i.code ? '✓' : '📋'}</button><span>{i.note || '—'}</span><span class="small">{i.uses}/{i.max_uses} utilisé</span></div>
      {:else}<p class="small">Aucun code disponible.</p>{/each}
      {#if used.length}
        <details>
          <summary>Déjà utilisés ({used.length})</summary>
          {#each used as i (i.code)}<div class="line gone"><span class="code">{i.code}</span><span>{i.note || '—'}</span><span class="small">{i.uses}/{i.max_uses}</span></div>{/each}
        </details>
      {/if}
    </section>
  {:else if tab === 'feedback'}
    <section class="card">
      {#each feedback as f (f.id)}
        <article class="fb">
          <p><strong class="stars">{'★'.repeat(f.rating)}{'☆'.repeat(5 - f.rating)}</strong> · {f.email || 'anonyme'} · <span class="small">{new Date(f.created_at).toLocaleString('fr-FR')}</span>
            <button onclick={async () => { await adminApi.deleteFeedback(f.id); await loadFeedback(); }}>Supprimer</button></p>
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
  .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr)); gap: 0.6rem; margin: 0.6rem 0 1rem; }
  .stats div { background: #fff; border: 2px solid var(--line); border-radius: 0.8rem; padding: 0.6rem 0.8rem; display: grid; }
  .stats strong { font-size: 1.6rem; }
  .stats span { font-size: 0.85rem; opacity: 0.7; }
  .tabs { display: flex; flex-wrap: wrap; gap: 0.4rem; margin-bottom: 0.8rem; }
  .tabs button { border-radius: 2rem; padding: 0.5rem 1rem; }
  .tabs button.on { background: #1e7a5a; color: #fff; }
  .search { width: 100%; max-width: 26rem; margin-bottom: 0.8rem; }
  .user { border-top: 2px solid var(--line); padding: 0.7rem 0; display: grid; gap: 0.4rem; }
  .user.off { opacity: 0.6; }
  .top { display: flex; flex-wrap: wrap; gap: 0.6rem; align-items: baseline; }
  .controls { display: flex; flex-wrap: wrap; gap: 1rem; align-items: center; }
  .usage { display: grid; gap: 0.2rem; }
  .usage progress { width: 100%; max-width: 22rem; height: 0.7rem; }
  .bad { color: #b00020; }
  .warn { color: #a15c00; }
  .badge { font-size: 0.8rem; padding: 0.1rem 0.5rem; border-radius: 1rem; background: #fde8e8; }
  .fresh { background: #eefaf3; border-radius: 0.8rem; padding: 0.6rem 0.9rem; margin-top: 0.8rem; }
  .code { font-family: ui-monospace, monospace; font-weight: 700; letter-spacing: 0.04em; }
  .line { display: flex; flex-wrap: wrap; gap: 0.8rem; align-items: center; padding: 0.35rem 0; border-top: 1px solid var(--line); }
  .line.gone { opacity: 0.55; }
  .plan { border-top: 2px solid var(--line); padding: 0.6rem 0; }
  .form { display: grid; grid-template-columns: repeat(auto-fit, minmax(13rem, 1fr)); gap: 0.6rem; margin-top: 0.6rem; align-items: end; }
  .form label { display: grid; gap: 0.2rem; }
  .flags { grid-column: 1 / -1; display: flex; flex-wrap: wrap; gap: 0.8rem; margin: 0; }
  .flags label { display: inline-flex; gap: 0.3rem; }
  .fb { border-top: 2px solid var(--line); padding-top: 0.5rem; }
  .stars { color: #c98a00; }
  .msg { white-space: pre-wrap; }
</style>
