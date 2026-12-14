<script lang="ts">
  import E from './E.svelte';
  /** Quelques confettis pour une bonne réponse ; une vraie pluie quand le niveau est réussi. */
  let { big = false }: { big?: boolean } = $props();

  const colors = ['#ff4d6d', '#ffc300', '#2e9bff', '#2ec27e', '#a45cf0', '#ff8a3d'];
  const shapes = ['', '', '', '⭐', '', '🌸', '', '', '🎈'];
  const pieces = $derived(Array.from({ length: big ? 220 : 30 }, (_, i) => ({
    left: (i * 37) % 100,
    // La grande fête arrive en trois vagues.
    delay: (i % 15) * 0.08 + (big ? (i % 3) * 1.4 : 0),
    time: 3 + (i % 5) * 0.25,
    color: colors[i % colors.length],
    shape: shapes[i % shapes.length],
    turn: ((i * 53) % 720) - 360
  })));
</script>

<div class="confetti" aria-hidden="true">
  {#if big}
    {#each ['🎆', '🎉', '🏆', '🎊', '🎆'] as burst, i (i)}<b style="left:{8 + i * 20}%; animation-delay:{i * 0.35}s"><E t={burst} /></b>{/each}
  {/if}
  {#each pieces as p, i (i)}
    <i
      class:emoji={p.shape}
      style="left:{p.left}%; background:{p.shape ? 'none' : p.color}; animation-delay:{p.delay}s; animation-duration:{p.time}s; --turn:{p.turn}deg"
      >{p.shape}</i
    >
  {/each}
</div>

<style>
  .confetti { position: fixed; inset: 0; pointer-events: none; overflow: hidden; z-index: 10; }
  i { position: absolute; top: -8vh; width: 16px; height: 26px; border-radius: 4px; opacity: 0; font-style: normal; animation: fall 3s linear forwards; }
  .emoji { width: auto; height: auto; font-size: 2.6rem; }
  b { position: absolute; top: 22%; font-size: 5rem; opacity: 0; animation: burst 1.2s ease-out 3; }
  @keyframes burst { 0% { opacity: 0; transform: scale(0.2); } 30% { opacity: 1; transform: scale(1.5); } 100% { opacity: 0; transform: scale(1.8) translateY(-3rem); } }
  @keyframes fall { 0%, 85% { opacity: 1; } 100% { opacity: 0; transform: translateY(105vh) rotate(var(--turn)); } }
</style>
