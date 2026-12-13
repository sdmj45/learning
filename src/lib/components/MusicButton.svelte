<script lang="ts">
  import { onMount } from 'svelte';
  import { t } from '$lib/i18n';
  import { musicWanted, setMusic, startMusic } from '$lib/music';

  let on = $state(true);
  onMount(() => {
    on = musicWanted();
  });
</script>

<svelte:window onpointerdown={startMusic} />

<button class="music noprint" aria-pressed={on} aria-label={t('music.label')} onclick={() => setMusic((on = !on))}>{on ? '🎵' : '🔇'}</button>

<style>
  .music { position: fixed; right: 0.5rem; top: 4.6rem; z-index: 25; width: 3.2rem; padding: 0; font-size: 1.4rem; }
</style>
