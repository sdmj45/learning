<script lang="ts">
  import { onMount } from 'svelte';
  import { t } from '$lib/i18n';
  import { isPlaying, musicWanted, setMusic, startMusic } from '$lib/music';

  let on = $state(true);
  let button: HTMLButtonElement;
  onMount(() => {
    on = musicWanted();
  });

  // Le bouton gère lui-même son appui : sinon la musique démarrerait puis s'arrêterait aussitôt.
  const touched = (event: PointerEvent) => !button.contains(event.target as Node) && startMusic();

  function toggle() {
    if (on && !isPlaying()) startMusic();
    else setMusic((on = !on));
  }
</script>

<svelte:window onpointerdown={touched} />

<button bind:this={button} class="music noprint" aria-pressed={on} aria-label={t('music.label')} onclick={toggle}>{on ? '🎵' : '🔇'}</button>

<style>
  .music { position: fixed; right: 0.5rem; top: 0.5rem; z-index: 25; width: 3.2rem; padding: 0; font-size: 1.4rem; }
</style>
