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
  <section class="card">
    <h2>Invitations</h2>
    <form class="row" onsubmit={(e) => (e.preventDefault(), create())}>
      <label>Nombre <input type="number" min="1" max="20" bind:value={count} /></label>
      <label>Utilisations par code <input type="number" min="1" max="100" bind:value={maxUses} /></label>
      <label>Note <input bind:value={note} maxlength="80" placeholder="Pour qui ?" /></label>
      <button class="primary">Créer</button>
    </form>
    {#if fresh.length}
      <p class="notice">Nouveaux codes (à transmettre) :<br />{#each fresh as c (c)}<strong>{c}</strong>{' '}{/each}</p>
    {/if}
    {#if data}
      <table>
        <thead><tr><th>Code</th><th>Note</th><th>Utilisé</th></tr></thead>
        <tbody>{#each data.invites as i (i.code)}<tr><td>{i.code}</td><td>{i.note}</td><td>{i.uses}/{i.max_uses}</td></tr>{/each}</tbody>
      </table>
    {/if}
  </section>
  <section class="card">
    <h2>Forfaits</h2>
    <p class="small">Les modifications s'appliquent tout de suite. Un forfait désactivé ne peut plus être attribué ; les comptes qui l'ont déjà le gardent. « Public » = à montrer aux parents plus tard.</p>
    {#if data?.plans?.length}
      <table>
        <thead><tr><th>Id</th><th>Nom</th><th>Jetons/mois</th><th>Prix (texte)</th><th>Stripe price id</th><th>Public</th><th>Actif</th><th></th></tr></thead>
        <tbody>
          {#each data.plans as p (p.id)}
            {@const row = { id: p.id, name: p.name, monthlyTokens: p.monthly_tokens, priceNote: p.price_note ?? '', public: !!p.public, active: p.active !== 0, stripePriceId: p.stripe_price_id ?? '', features: parseFeatures(p.features) }}
            <tr>
              <td>{p.id}</td>
              <td><input aria-label="Nom" bind:value={row.name} /></td>
              <td><input aria-label="Jetons par mois" type="number" min="0" step="10000" style="width:7rem" bind:value={row.monthlyTokens} /></td>
              <td><input aria-label="Prix" bind:value={row.priceNote} placeholder="ex. 4,99 €/mois" /></td>
              <td><input aria-label="Stripe price id" bind:value={row.stripePriceId} placeholder="price_…" /></td>
              <td><input aria-label="Public" type="checkbox" bind:checked={row.public} /></td>
              <td><input aria-label="Actif" type="checkbox" bind:checked={row.active} /></td>
              <td><button onclick={() => savePlan(row)}>Enregistrer</button></td>
            </tr>
            <tr>
              <td colspan="8" class="small">
                <label>Enfants max <input aria-label="Enfants max" type="number" min="1" max="99" style="width:4rem" bind:value={row.features.max_children} /></label>
                {#each FEATURE_FLAGS as k (k)}<label><input type="checkbox" bind:checked={row.features[k]} /> {k}</label>{' '}{/each}
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
      <h3>Nouveau forfait</h3>
      <p>
        <input aria-label="Identifiant" placeholder="id (ex. famille)" bind:value={np.id} />
        <input aria-label="Nom" placeholder="Nom" bind:value={np.name} />
        <input aria-label="Jetons par mois" type="number" min="0" step="10000" style="width:7rem" bind:value={np.monthlyTokens} />
        <input aria-label="Prix" placeholder="Prix (texte)" bind:value={np.priceNote} />
        <label><input type="checkbox" bind:checked={np.public} /> public</label>
        <label>Enfants max <input type="number" min="1" max="99" style="width:4rem" bind:value={np.features.max_children} /></label>
        {#each FEATURE_FLAGS as k (k)}<label><input type="checkbox" bind:checked={np.features[k]} /> {k}</label>{' '}{/each}
        <button class="primary" onclick={async () => { if (await savePlan(np)) np = { ...np, id: '', name: '', priceNote: '', features: noFeatures() }; }}>Créer</button>
      </p>
    {:else}
      <p class="small">Appliquez d'abord les migrations 0004 et 0005.</p>
    {/if}
  </section>
  <section class="card">
    <h2>Utilisateurs</h2>
    {#if data}
      <table>
        <thead><tr><th>E-mail</th><th>Depuis</th><th>IA</th><th>Forfait</th><th>Jetons ce mois</th><th>Accès</th></tr></thead>
        <tbody>
          {#each data.users as u (u.id)}
            {@const used = (u.tokens_in ?? 0) + (u.tokens_out ?? 0)}
            {@const limit = (data.plans?.find((p) => p.id === u.plan)?.monthly_tokens ?? 0) + (u.extra_tokens ?? 0)}
            {@const pct = limit ? Math.round((used / limit) * 100) : used ? 100 : 0}
            <tr>
              <td>{u.email}</td>
              <td>{date(u.created_at)}</td>
              <td><label><input type="checkbox" checked={!!u.ai_enabled} onchange={async (e) => { await adminApi.ai(u.id, e.currentTarget.checked); await load(); }} /> IA</label></td>
              <td>
                {#if data.plans?.length}
                  <select aria-label="Forfait" value={u.plan} onchange={async (e) => { await adminApi.plan(u.id, e.currentTarget.value, u.extra_tokens ?? 0); await load(); }}>
                    {#each data.plans.filter((p) => p.active !== 0 || p.id === u.plan) as p (p.id)}<option value={p.id}>{p.name} ({p.monthly_tokens.toLocaleString('fr-FR')})</option>{/each}
                  </select>
                  <label>+ <input type="number" min="0" step="10000" style="width:7rem" value={u.extra_tokens ?? 0} onchange={async (e) => { await adminApi.plan(u.id, u.plan ?? 'beta', Number(e.currentTarget.value) || 0); await load(); }} /></label>
                {/if}
              </td>
              <td>{used.toLocaleString('fr-FR')}{#if u.ai_enabled && limit}{' '}/ {limit.toLocaleString('fr-FR')}{/if}{#if pct >= 100} <strong style="color:#b00020">⛔ {pct} %</strong>{:else if pct >= 80} <strong style="color:#a15c00">⚠️ {pct} %</strong>{/if}</td>
              <td><label><input type="checkbox" checked={!u.disabled} onchange={async (e) => { await adminApi.disable(u.id, !e.currentTarget.checked); await load(); }} /> actif</label></td>
            </tr>
          {/each}
        </tbody>
      </table>
    {/if}
  </section>
  <section class="card">
    <h2>Avis des testeurs ({feedback.length})</h2>
    {#each feedback as f (f.id)}
      <article class="fb">
        <p><strong>{'★'.repeat(f.rating)}{'☆'.repeat(5 - f.rating)}</strong> · {f.email || 'anonyme'} · {new Date(f.created_at).toLocaleString('fr-FR')}
          <button onclick={async () => { await adminApi.deleteFeedback(f.id); await loadFeedback(); }}>Supprimer</button></p>
        {#if f.message}<p class="msg">{f.message}</p>{/if}
        {#if f.image}<img src={f.image} alt="Capture jointe" width="240" />{/if}
      </article>
    {:else}
      <p>Aucun avis pour l'instant.</p>
    {/each}
  </section>
{/if}
<style>
  .fb { border-top: 2px solid var(--line); padding-top: 0.5rem; }
  .msg { white-space: pre-wrap; }
</style>
