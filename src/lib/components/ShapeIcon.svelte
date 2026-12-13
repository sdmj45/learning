<script lang="ts">
  let { shape, color }: { shape: string; color: string } = $props();
</script>

<svg viewBox="0 0 100 100" width="90" height="90" fill={color} aria-hidden="true">
  {#if shape === 'circle'}<circle cx="50" cy="50" r="42" />
  {:else if shape === 'square'}<rect x="12" y="12" width="76" height="76" />
  {:else if shape === 'rectangle'}<rect x="3" y="28" width="94" height="44" />
  {:else}<polygon points="50,8 94,88 6,88" />{/if}
</svg>
