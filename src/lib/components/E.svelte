<script lang="ts">
  import { CLAY, pieces } from '$lib/emoji';

  let { t }: { t: string | number } = $props();
</script>

{#each pieces(String(t)) as p, i (i)}{#if p.icon}<img class="emo" src={CLAY[p.icon] ? `/clay/icon-${CLAY[p.icon]}.webp` : `/fluent/${p.icon}.png`} alt={p.text} draggable="false" />{:else}{p.text}{/if}{/each}
