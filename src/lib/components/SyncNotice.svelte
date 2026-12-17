<script lang="ts">
  /** Information affichée une fois : la synchronisation est active par défaut et se coupe dans l'espace parents. */
  import { account } from '$lib/account.svelte';
  import { page } from '$app/state';
  import { ackNotice, status } from '$lib/sync.svelte';
  import { t } from '$lib/i18n';
  const show = $derived(status.notice && !!account.me && (page.url.pathname.startsWith('/parent') || page.url.pathname === '/'));
</script>

{#if show}
  <aside class="notice noprint" role="status" aria-label={t('beta.sync.title')}>
    <p>🔄 {t('beta.sync.notice')}</p>
    <button class="primary" onclick={ackNotice}>{t('beta.sync.gotit')}</button>
  </aside>
{/if}
