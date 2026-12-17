<script lang="ts">
  /** Synchronisation de la progression du Code de la route : pas d'espace parents ici, l'utilisateur la gère lui-même. */
  import { onMount } from 'svelte';
  import { account } from '$lib/account.svelte';
  import { ackNotice, loadSync, setSync, status, syncNow } from '$lib/sync.svelte';
  import type { Key } from './strings';

  let { t, onsynced }: { t: (k: Key, v?: Record<string, string | number>) => string; onsynced: () => void } = $props();
  let msg = $state('');
  const s = $derived(status.state);

  onMount(async () => {
    status.state = loadSync();
    // Première fois : l'information est affichée dans l'encadré ci-dessous, la synchronisation démarre au clic « Compris ».
    if (account.me && status.state.on) {
      await syncNow();
      onsynced();
    }
  });
  async function gotIt() {
    await ackNotice();
    onsynced();
  }
  async function toggle(event: Event) {
    const on = (event.target as HTMLInputElement).checked;
    msg = '';
    if (on) {
      const ok = await setSync(true);
      msg = ok ? t('syncOk') : t('syncErr');
      onsynced();
    } else await setSync(false);
  }
  async function now() {
    const r = await syncNow({ force: true });
    msg = r === 'ok' ? t('syncOk') : t('syncErr');
    onsynced();
  }
</script>

{#if account.me}
  <section class="panel">
    <h2>🔄 {t('syncTitle')}</h2>
    {#if s.on === null}
      <p>{t('syncNotice')}</p>
      <p class="row"><button class="primary" onclick={gotIt}>{t('syncGotIt')}</button></p>
    {:else}
      <label class="check"><input type="checkbox" checked={!!s.on} onchange={toggle} /> {t('syncToggle')}</label>
      {#if s.on}
        <p class="row"><button class="primary" disabled={status.busy} onclick={now}>{t('syncNow')}</button></p>
        {#if s.lastSync}<p class="small">{t('syncLast', { when: new Date(s.lastSync).toLocaleString() })}</p>{/if}
      {/if}
    {/if}
    {#if msg}<p class="small" role="status">{msg}</p>{/if}
  </section>
{/if}

<style>
  .check { display: flex; gap: 0.5rem; align-items: center; font-weight: 600; }
  .small { font-size: 0.9rem; color: #52606d; }
  .row { margin: 0.6rem 0; }
  button.primary { background: #1b3a5c; color: #fff; border-radius: 0.5rem; border: 0; padding: 0.6rem 1.2rem; font-size: 1rem; min-height: 2.8rem; box-shadow: none; }
</style>
