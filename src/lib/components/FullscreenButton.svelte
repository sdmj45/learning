<script lang="ts">
  import { onMount } from 'svelte';
  import { t } from '$lib/i18n';

  /** Cache la barre d'adresse quand l'application est ouverte depuis un raccourci ou le navigateur. */
  let possible = $state(false);
  let full = $state(false);

  onMount(() => {
    possible = document.fullscreenEnabled && !matchMedia('(display-mode: standalone)').matches;
  });

  const toggle = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {});
</script>

<svelte:document onfullscreenchange={() => (full = !!document.fullscreenElement)} />

{#if possible}
  <button class="full noprint" aria-pressed={full} aria-label={t(full ? 'screen.exit' : 'screen.full')} onclick={toggle}>{full ? '🗗' : '⛶'}</button>
{/if}

<style>
  .full { position: fixed; right: 4.2rem; top: 0.5rem; z-index: 25; width: 3.2rem; padding: 0; font-size: 1.6rem; }
</style>
