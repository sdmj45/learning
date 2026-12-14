<script lang="ts">
  import { onMount } from 'svelte';
  import { androidVersion, tooOld } from '$lib/android';
  import { t } from '$lib/i18n';
  import { install, installApp } from '$lib/install.svelte';

  let help = $state(false);
  /** Inconnu tant que la version n'est pas lue : le bouton n'apparaît pas pour disparaître ensuite. */
  let old = $state<boolean>();
  onMount(async () => {
    old = tooOld(await androidVersion());
  });
</script>

{#if install.installed || old === undefined}
  <!-- rien à proposer -->
{:else if old}
  <a class="button primary" href="/download/piou-piou.apk" download>📲 {t('install.apk')}</a>
  <ol class="notice">
    <li>{t('install.apk.step1')}</li>
    <li>{t('install.apk.step2')}</li>
    <li>{t('install.apk.step3')}</li>
  </ol>
{:else}
  <button class="primary" onclick={() => (install.available ? installApp() : (help = !help))}>📲 {t('install.button')}</button>
  {#if help}<p class="notice" role="status">{t('install.help')}</p>{/if}
{/if}
