<script lang="ts">
  let { shape, color }: { shape: string; color: string } = $props();
</script>

<svg viewBox="0 0 100 100" width="140" height="140" fill={color} aria-hidden="true">
  {#if shape === 'circle'}<circle cx="50" cy="50" r="42" />
  {:else if shape === 'square'}<rect x="12" y="12" width="76" height="76" />
  {:else if shape === 'rectangle'}<rect x="3" y="28" width="94" height="44" />
  {:else if shape === 'star'}<polygon points="50,5 61,38 96,38 68,59 79,93 50,72 21,93 32,59 4,38 39,38" />
  {:else if shape === 'heart'}<path d="M50 90 C10 62 2 40 14 22 C26 6 44 12 50 28 C56 12 74 6 86 22 C98 40 90 62 50 90z" />
  {:else if shape === 'hexagon'}<polygon points="27,10 73,10 96,50 73,90 27,90 4,50" />
  {:else}<polygon points="50,8 94,88 6,88" />{/if}
</svg>
