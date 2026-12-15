<script lang="ts">
  /** Petite explosion d'émojis autour du centre de l'écran : l'effet de bonne réponse choisi à la boutique. */
  let { emoji }: { emoji: string } = $props();
  const bits = Array.from({ length: 14 }, (_, i) => ({ angle: (i / 14) * 360, dist: 90 + (i % 4) * 30, delay: (i % 5) * 0.04, size: 1.4 + (i % 3) * 0.5 }));
</script>

<div class="fx" aria-hidden="true">
  {#each bits as b, i (i)}
    <i style="--a:{b.angle}deg; --d:{b.dist}px; animation-delay:{b.delay}s; font-size:{b.size}rem">{emoji}</i>
  {/each}
</div>

<style>
  .fx { position: fixed; left: 50%; top: 42%; width: 0; height: 0; pointer-events: none; z-index: 12; }
  i { position: absolute; font-style: normal; opacity: 0; animation: pop 1.1s ease-out forwards; }
  @keyframes pop { 0% { opacity: 0; transform: rotate(var(--a)) translateY(0) scale(0.3); } 20% { opacity: 1; } 100% { opacity: 0; transform: rotate(var(--a)) translateY(calc(var(--d) * -1)) scale(1.2); } }
</style>
