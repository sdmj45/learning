<script lang="ts">
  /** Le cadeau de fin de série : il tremble, s'ouvre et libère des étoiles. */
</script>

<div class="gift" aria-hidden="true">
  <span class="rays"></span>
  <img class="box" src="/clay/icon-gift.webp" alt="" />
  {#each ['2b50', '1f31f', '1f3c6', '1f31f', '2b50'] as icon, i (i)}
    <img class="prize" src="/fluent/{icon}.webp" alt="" style="--x:{(i - 2) * 4.2}rem; --y:{-5 - (2 - Math.abs(i - 2)) * 1.6}rem" />
  {/each}
</div>

<style>
  .gift { position: relative; height: 13rem; perspective: 40rem; }
  img, .rays { position: absolute; left: 50%; bottom: 0; translate: -50% 0; }
  .box { width: 8rem; animation: shake-box 1.4s ease-in-out both; }
  .rays { width: 16rem; height: 16rem; bottom: -4rem; border-radius: 50%; background: repeating-conic-gradient(rgb(255 224 102 / 0.75) 0 12deg, transparent 12deg 30deg); mask-image: radial-gradient(circle, #000 20%, transparent 70%); animation: shine 1s 1.2s both, turn 9s linear infinite; }
  .prize { width: 3.4rem; opacity: 0; animation: out 0.9s 1.25s cubic-bezier(0.2, 0.9, 0.3, 1.4) forwards; }
  @keyframes shake-box { 0% { transform: scale(0.3) rotateY(0); } 25% { transform: scale(1) rotateY(360deg); } 40%, 60%, 80% { rotate: -9deg; } 50%, 70% { rotate: 9deg; } 90% { transform: scale(1.25) rotateY(360deg); rotate: 0deg; } 100% { transform: scale(1) rotateY(360deg); } }
  @keyframes out { from { opacity: 0; transform: translate(0, -2rem) scale(0.2); } to { opacity: 1; transform: translate(var(--x), var(--y)) scale(1) rotate(360deg); } }
  @keyframes shine { from { opacity: 0; scale: 0.2; } to { opacity: 1; scale: 1; } }
  @keyframes turn { to { rotate: 360deg; } }
  @media (prefers-reduced-motion: reduce) { .box, .rays { animation: none; } .prize { animation: none; opacity: 1; transform: translate(var(--x), var(--y)); } }
</style>
