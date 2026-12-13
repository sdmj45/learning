<script lang="ts"></script>

<!-- Décor de conte : soleil, ballons, petites bêtes et collines fleuries, derrière le contenu. -->
<div class="sky" aria-hidden="true">
  <span class="sun">🌞</span>
  <span class="drift" style="top:6%">☁️</span>
  <span class="drift" style="top:30%; animation-delay:-22s; font-size:3rem">☁️</span>
  <span class="drift" style="top:55%; animation-delay:-9s; font-size:2.6rem; animation-duration:34s">🦋</span>
  <span class="drift" style="top:18%; animation-delay:-3s; font-size:2rem; animation-duration:26s">🐝</span>
  <span class="balloon" style="left:4%">🎈</span>
  <span class="balloon" style="left:92%; animation-delay:-13s">🎈</span>
  <svg class="hills" viewBox="0 0 1200 160" preserveAspectRatio="none">
    <path d="M0 90 Q200 20 430 85 T860 80 T1200 60 V160 H0z" fill="#bfe8a8" />
    <path d="M0 130 Q260 70 560 125 T1200 110 V160 H0z" fill="#9bd97f" />
  </svg>
  {#each ['🌷', '🌼', '🍄', '🌸', '🐌', '🌻', '🌷', '🐞'] as flower, i (i)}
    <span class="flower" style="left:{3 + i * 12.5}%; animation-delay:{-i * 0.4}s">{flower}</span>
  {/each}
</div>

<style>
  .sky { position: fixed; inset: 0; z-index: -1; pointer-events: none; overflow: hidden; }
  .sky span { position: absolute; }
  .sun { right: 3%; top: 2%; font-size: 4.5rem; animation: spin 24s linear infinite; }
  .drift { left: -12vw; font-size: 4rem; opacity: 0.6; animation: drift 60s linear infinite; }
  .balloon { top: 105%; font-size: 3rem; opacity: 0.7; animation: rise 28s linear infinite; }
  .hills { position: absolute; bottom: 0; width: 100%; height: 6rem; }
  .flower { bottom: 0.6rem; font-size: 2rem; animation: sway 3s ease-in-out infinite; transform-origin: bottom; }
  @keyframes drift { to { transform: translateX(125vw); } }
  @keyframes rise { 50% { margin-left: 2rem; } to { transform: translateY(-125vh); } }
  @keyframes spin { to { transform: rotate(360deg); } }
  @keyframes sway { 50% { transform: rotate(12deg); } }
  @media print { .sky { display: none; } }
</style>
