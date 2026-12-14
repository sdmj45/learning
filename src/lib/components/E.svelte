<script lang="ts">
  import { pieces } from '$lib/emoji';

  let { t }: { t: string | number } = $props();
</script>

{#each pieces(String(t)) as p, i (i)}{#if p.icon}<img class="emo" src="/fluent/{p.icon}.png" alt={p.text} draggable="false" />{:else}{p.text}{/if}{/each}
