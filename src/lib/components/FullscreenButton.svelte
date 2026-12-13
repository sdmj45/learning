<script lang="ts">
  import { onMount } from 'svelte';
  import { t } from '$lib/i18n';

  /** Cache la barre d'adresse quand l'application est ouverte depuis un raccourci ou le navigateur. */
  let possible = $state(false);
  let full = $state(false);

  onMount(() => {
    possible = document.fullscreenEnabled && !matchMedia('(display-mode: standalone)').matches;
  });

  /** Choix mémorisé : un rechargement (mise à jour) fait toujours sortir du plein écran. */
  const KEY = 'learnnest-fullscreen';
  let button = $state<HTMLButtonElement>();

  const enter = () => document.documentElement.requestFullscreen().catch(() => {});

  function toggle() {
    if (document.fullscreenElement) {
      sessionStorage.removeItem(KEY);
      void document.exitFullscreen().catch(() => {});
    } else {
      sessionStorage.setItem(KEY, 'on');
      void enter();
    }
  }

  // Le navigateur n'autorise le plein écran qu'après un geste : on le reprend au premier appui.
  function restore(event: PointerEvent) {
    if (possible && !document.fullscreenElement && sessionStorage.getItem(KEY) && !button?.contains(event.target as Node)) void enter();
  }
</script>

<svelte:window onpointerup={restore} />
<svelte:document onfullscreenchange={() => (full = !!document.fullscreenElement)} />

{#if possible}
  <button bind:this={button} class="full noprint" aria-pressed={full} aria-label={t(full ? 'screen.exit' : 'screen.full')} onclick={toggle}>{full ? '🗗' : '⛶'}</button>
{/if}

<style>
  .full { position: fixed; right: 4.2rem; top: 0.5rem; z-index: 25; width: 3.2rem; padding: 0; font-size: 1.6rem; }
</style>
