<script lang="ts">
  /** Couyaya dans une pose de réaction (static/clay/couyaya-<pose>.webp) ; sans image, la mascotte dessinée prend le relais. */
  import Mascot from './Mascot.svelte';
  let { pose, size = 96, level = 1, girl = false }: { pose: 'happy' | 'oops' | 'thinking' | 'celebrate' | 'sleep'; size?: number; level?: number; girl?: boolean } = $props();
  let broken = $state(false);
</script>

{#if broken}
  <Mascot {level} {size} {girl} happy={pose === 'happy' || pose === 'celebrate'} />
{:else}
  <img class="pose" src="/clay/couyaya-{pose}.webp" alt="" width={size} height={size} draggable="false" onerror={() => (broken = true)} />
{/if}

<style>
  .pose { display: inline-block; object-fit: contain; filter: drop-shadow(0 4px 4px rgb(0 0 0 / 0.18)); }
</style>
