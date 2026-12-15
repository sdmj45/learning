<script lang="ts">
  import { onMount } from 'svelte';
  import { adminApi, account } from '$lib/account.svelte';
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
  onMount(load);

  async function create() {
    const r = await adminApi.invites(count, maxUses, note);
    if (r.ok) {
      fresh = r.body.codes;
      await load();
    } else error = r.body.error ?? '';
  }
  const date = (at: number) => new Date(at).toLocaleDateString('fr-FR');
</script>

<p><a href="/parent">← {t('p.title')}</a></p>
<h1>🛠️ Administration</h1>
{#if !account.me?.admin}
  <p class="notice">Réservé aux administrateurs.</p>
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
    <h2>Utilisateurs</h2>
    {#if data}
      <table>
        <thead><tr><th>E-mail</th><th>Depuis</th><th>IA</th><th>Accès</th></tr></thead>
        <tbody>
          {#each data.users as u (u.id)}
            <tr>
              <td>{u.email}</td>
              <td>{date(u.created_at)}</td>
              <td><label><input type="checkbox" checked={!!u.ai_enabled} onchange={async (e) => { await adminApi.ai(u.id, e.currentTarget.checked); await load(); }} /> IA</label></td>
              <td><label><input type="checkbox" checked={!u.disabled} onchange={async (e) => { await adminApi.disable(u.id, !e.currentTarget.checked); await load(); }} /> actif</label></td>
            </tr>
          {/each}
        </tbody>
      </table>
    {/if}
  </section>
{/if}
