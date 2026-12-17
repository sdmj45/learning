<script lang="ts">
  import { CLAY, GS, pieces } from '$lib/emoji';

  let { t }: { t: string | number } = $props();
</script>

{#if (String(t).startsWith('/games/') || String(t).startsWith('/zh/'))}<img class="emo game" src={String(t)} alt="" draggable="false" />{:else}{#each pieces(String(t)) as p, i (i)}{#if p.icon}<img class="emo" src={CLAY[p.icon] ? `/clay/${CLAY[p.icon]}.webp` : GS[p.icon] ? `/gs/gs-${GS[p.icon]}.webp` : `/fluent/${p.icon}.webp`} alt={p.text} draggable="false" />{:else}{p.text}{/if}{/each}{/if}
