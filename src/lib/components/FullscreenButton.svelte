<script lang="ts">
  import { onMount } from 'svelte';
  import { t } from '$lib/i18n';

  /** Cache la barre d'adresse quand l'application est ouverte depuis un raccourci ou le navigateur. */
  let possible = $state(false);
  let full = $state(false);

  onMount(() => {
    possible = document.fullscreenEnabled && !matchMedia('(display-mode: standalone)').matches;
  });

  /** Plein écran par défaut ; seul l'appui sur le bouton pour en sortir le désactive. */
  const KEY = 'learnnest-fullscreen';
  let button = $state<HTMLButtonElement>();

  const enter = () => document.documentElement.requestFullscreen().catch(() => {});

  function toggle() {
    if (document.fullscreenElement) {
      localStorage.setItem(KEY, 'off');
      void document.exitFullscreen().catch(() => {});
    } else {
      localStorage.removeItem(KEY);
      void enter();
    }
  }

  // Le navigateur n'autorise le plein écran qu'après un geste : on le prend au premier appui
  // (à l'ouverture, ou après une mise à jour qui recharge la page).
  function restore(event: PointerEvent) {
    if (possible && !document.fullscreenElement && localStorage.getItem(KEY) !== 'off' && !button?.contains(event.target as Node)) void enter();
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
