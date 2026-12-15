<script lang="ts">
  /** Petite explosion autour du centre de l'écran : l'effet de bonne réponse choisi à la boutique (image 3D, sinon émoji). */
  let { emoji, img }: { emoji: string; img?: string } = $props();
  const many = Array.from({ length: 14 }, (_, i) => ({ angle: (i / 14) * 360, dist: 90 + (i % 4) * 30, delay: (i % 5) * 0.04, size: 1.4 + (i % 3) * 0.5 }));
  const few = Array.from({ length: 5 }, (_, i) => ({ angle: (i / 5) * 360 + 20, dist: 110 + (i % 2) * 40, delay: i * 0.05, size: 70 + (i % 3) * 22 }));
</script>

<div class="fx" aria-hidden="true">
  {#if img}
    {#each few as b, i (i)}
      <img src="/clay/{img}.webp" alt="" draggable="false" style="--a:{b.angle}deg; --d:{b.dist}px; animation-delay:{b.delay}s; width:{b.size}px" />
    {/each}
  {:else}
    {#each many as b, i (i)}
      <i style="--a:{b.angle}deg; --d:{b.dist}px; animation-delay:{b.delay}s; font-size:{b.size}rem">{emoji}</i>
    {/each}
  {/if}
</div>

<style>
  .fx { position: fixed; left: 50%; top: 42%; width: 0; height: 0; pointer-events: none; z-index: 12; }
  i { position: absolute; font-style: normal; opacity: 0; animation: pop 1.1s ease-out forwards; }
  img { position: absolute; height: auto; margin: -35px 0 0 -35px; opacity: 0; animation: popimg 1.3s ease-out forwards; filter: drop-shadow(0 4px 6px rgb(0 0 0 / 0.25)); }
  @keyframes pop { 0% { opacity: 0; transform: rotate(var(--a)) translateY(0) scale(0.3); } 20% { opacity: 1; } 100% { opacity: 0; transform: rotate(var(--a)) translateY(calc(var(--d) * -1)) scale(1.2); } }
  @keyframes popimg { 0% { opacity: 0; transform: rotate(var(--a)) translateY(0) rotate(calc(var(--a) * -1)) scale(0.3); } 20% { opacity: 1; } 100% { opacity: 0; transform: rotate(var(--a)) translateY(calc(var(--d) * -1)) rotate(calc(var(--a) * -1)) scale(1); } }
</style>
