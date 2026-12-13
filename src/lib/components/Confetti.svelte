<script lang="ts">
  const colors = ['#ff7a59', '#ffd23f', '#5ab4f0', '#46c28e', '#b77cf0'];
  const pieces = Array.from({ length: 36 }, (_, i) => ({
    left: (i * 37) % 100,
    delay: (i % 9) * 0.05,
    color: colors[i % colors.length],
    turn: ((i * 53) % 720) - 360
  }));
</script>

<div class="confetti" aria-hidden="true">
  {#each pieces as p, i (i)}
    <i style="left:{p.left}%; background:{p.color}; animation-delay:{p.delay}s; --turn:{p.turn}deg"></i>
  {/each}
</div>

<style>
  .confetti { position: fixed; inset: 0; pointer-events: none; overflow: hidden; z-index: 10; }
  i { position: absolute; top: -3vh; width: 10px; height: 16px; border-radius: 3px; opacity: 0; animation: fall 1.6s ease-in forwards; }
  @keyframes fall { 0% { opacity: 1; } 100% { opacity: 0; transform: translateY(95vh) rotate(var(--turn)); } }
</style>
