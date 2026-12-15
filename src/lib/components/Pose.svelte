<script lang="ts">
  /** Couyaya dans une pose de réaction (static/clay/couyaya-<pose>.webp) ; sans image, la mascotte dessinée prend le relais. */
  import Mascot from './Mascot.svelte';
  let { pose, size = 96, level = 1, girl = false }: { pose: 'happy' | 'oops' | 'thinking' | 'celebrate' | 'sleep' | 'baby-wave' | 'baby-clap' | 'baby-point' | 'empty-state' | 'loading' | 'offline' | 'time-limit' | 'parent-gate' | 'gate-private' | 'parent-progress' | 'parent-strong' | 'parent-improve' | 'parent-settings'; size?: number; level?: number; girl?: boolean } = $props();
  let broken = $state(false);
  const file = $derived(['empty-state', 'loading', 'offline', 'time-limit', 'parent-gate', 'gate-private', 'parent-progress', 'parent-strong', 'parent-improve', 'parent-settings'].includes(pose) ? pose : `couyaya-${pose}`);
</script>

{#if broken}
  <Mascot {level} {size} {girl} happy={pose === 'happy' || pose === 'celebrate' || pose === 'baby-clap'} />
{:else}
  <img class="pose" src="/clay/{file}.webp" alt="" width={size} height={size} draggable="false" onerror={() => (broken = true)} />
{/if}

<style>
  .pose { display: inline-block; object-fit: contain; filter: drop-shadow(0 4px 4px rgb(0 0 0 / 0.18)); }
</style>
