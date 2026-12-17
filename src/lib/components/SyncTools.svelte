<script lang="ts">
  /** Espace parents : synchronisation multi-appareils (facultative). */
  import { account } from '$lib/account.svelte';
  import { loadSync, setSync, status, syncNow } from '$lib/sync.svelte';
  import { t } from '$lib/i18n';
  import { onMount } from 'svelte';

  let msg = $state('');
  const s = $derived(status.state);
  const when = (at: number) => new Date(at).toLocaleString();

  onMount(() => (status.state = loadSync()));

  async function toggle(event: Event) {
    const on = (event.target as HTMLInputElement).checked;
    msg = '';
    if (on) msg = (await setSync(true)) ? t('beta.sync.ok') : t('beta.sync.error');
    else await setSync(false);
  }
  async function now() {
    const r = await syncNow({ force: true });
    msg = r === 'ok' ? t('beta.sync.ok') : r === 'held' ? t('beta.sync.held') : r === 'paused' ? t('beta.sync.paused') : t('beta.sync.error');
  }
  async function wipe() {
    if (!confirm(t('beta.sync.confirmWipe'))) return;
    await setSync(false, true);
    msg = '';
  }
</script>

{#if account.me}
  <section class="card noprint">
    <details>
      <summary><h2 class="inline">🔄 {t('beta.sync.title')}</h2></summary>
      <p>{t('beta.sync.intro')}</p>
      <p class="small">{t('beta.sync.newdevice')}</p>
      <label class="check"><input type="checkbox" checked={!!s.on} onchange={toggle} /> {t('beta.sync.toggle')}</label>
      {#if s.on}
        <div class="row">
          <button class="primary" disabled={status.busy} onclick={now}>{t('beta.sync.now')}</button>
          <button disabled={status.busy} onclick={wipe}>{t('beta.sync.wipe')}</button>
        </div>
        <p class="small">{s.lastSync ? t('beta.sync.last', { when: when(s.lastSync) }) : t('beta.sync.never')}</p>
        {#if s.mode === 'paused'}<p class="notice">{t('beta.sync.paused')}</p>{:else if s.mode === 'slow'}<p class="small">{t('beta.sync.slow')}</p>{/if}
      {/if}
      {#if msg}<p class="notice" role="status">{msg}</p>{/if}
    </details>
  </section>
{/if}

<style>
  .inline { display: inline; font-size: 1.2rem; }
  .row { display: flex; gap: 0.6rem; flex-wrap: wrap; margin: 0.6rem 0; }
  .check { display: flex; gap: 0.6rem; align-items: center; margin-top: 0.6rem; }
  .check input { min-height: 0; width: 1.5rem; height: 1.5rem; }
</style>
