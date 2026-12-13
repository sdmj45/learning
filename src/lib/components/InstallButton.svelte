<script lang="ts">
  import { t } from '$lib/i18n';
  import { install, installApp } from '$lib/install.svelte';

  let help = $state(false);
</script>

{#if !install.installed}
  <button class="primary" onclick={() => (install.available ? installApp() : (help = !help))}>📲 {t('install.button')}</button>
  {#if help}<p class="notice" role="status">{t('install.help')}</p>{/if}
{/if}
