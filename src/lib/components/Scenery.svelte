<script lang="ts">
  import E from './E.svelte';
  const FLOWERS = ['#ff6f91', '#ffd23f', '#fff', '#b77cf0', '#ff9f1c'];
  const TREES = [
    { x: 80, y: 250, s: 1.1 },
    { x: 170, y: 285, s: 0.8 },
    { x: 1030, y: 240, s: 1.2 },
    { x: 1130, y: 280, s: 0.9 }
  ];
</script>

<!-- Paysage de dessin animé, dessiné pour l'application : ciel, arc-en-ciel, collines, maison et rivière. -->
<div class="sky" aria-hidden="true">
  <svg class="land" viewBox="0 0 1200 420" preserveAspectRatio="xMidYMax slice">
    <g fill="none" stroke-width="16" opacity="0.55">
      {#each ['#ff6b6b', '#ffa94d', '#ffe066', '#8ce99a', '#74c0fc', '#b197fc'] as colour, i (colour)}
        <path d="M{250 + i * 16} 330 A{350 - i * 16} {300 - i * 16} 0 0 1 {950 - i * 16} 330" stroke={colour} />
      {/each}
    </g>
    <path d="M0 250 Q180 150 400 240 T800 230 Q1000 160 1200 230 V420 H0z" fill="#b9e89a" />
    <path d="M0 320 Q220 230 470 305 T930 300 Q1080 260 1200 300 V420 H0z" fill="#8fd670" />
    <path d="M560 300 C600 330 500 350 570 380 S640 400 600 420 H730 C770 390 660 375 650 355 S690 320 600 300z" fill="#7fd0ff" />
    <g transform="translate(860 232)">
      <rect x="0" y="34" width="74" height="52" rx="4" fill="#ffe0b3" />
      <path d="M-10 38 L37 0 L84 38z" fill="#ff6b6b" />
      <rect x="28" y="55" width="20" height="31" rx="9" fill="#a86a33" />
      <circle cx="14" cy="55" r="8" fill="#9bdcff" /><circle cx="61" cy="55" r="8" fill="#9bdcff" />
    </g>
    {#each TREES as tree (tree.x)}
      <g transform="translate({tree.x} {tree.y}) scale({tree.s})">
        <rect x="-7" y="20" width="14" height="44" rx="5" fill="#a86a33" />
        <g fill="#4fbf63"><circle cx="0" cy="0" r="32" /><circle cx="-24" cy="20" r="23" /><circle cx="24" cy="20" r="23" /></g>
        <g fill="#ff6b6b"><circle cx="-12" cy="-6" r="5" /><circle cx="16" cy="10" r="5" /><circle cx="-20" cy="24" r="5" /></g>
      </g>
    {/each}
    <path d="M0 385 Q300 345 600 390 T1200 375 V420 H0z" fill="#72c455" />
    {#each { length: 22 } as _, i (i)}
      <g transform="translate({22 + i * 55} {388 + ((i * 7) % 24)})">
        <g fill={FLOWERS[i % FLOWERS.length]}><circle cy="-6" r="5" /><circle cx="6" r="5" /><circle cy="6" r="5" /><circle cx="-6" r="5" /></g>
        <circle r="3.5" fill="#f59f00" />
      </g>
    {/each}
  </svg>
  <i class="halo h1"></i>
  <i class="halo h2"></i>
  <span class="sun"><E t="🌞" /></span>
  <span class="drift far" style="top:12%; animation-delay:-40s"><E t="☁️" /></span>
  <span class="drift far" style="top:42%; animation-delay:-75s"><E t="☁️" /></span>
  <span class="drift" style="top:6%"><E t="☁️" /></span>
  <span class="drift" style="top:30%; animation-delay:-22s; font-size:3rem"><E t="☁️" /></span>
  <span class="drift" style="top:55%; animation-delay:-9s; font-size:2.6rem; animation-duration:34s"><E t="🦋" /></span>
  <span class="drift" style="top:18%; animation-delay:-3s; font-size:2rem; animation-duration:26s"><E t="🐝" /></span>
  <span class="balloon" style="left:4%"><E t="🎈" /></span>
  <span class="balloon" style="left:92%; animation-delay:-13s"><E t="🎈" /></span>
</div>

<style>
  .sky { position: fixed; inset: 0; z-index: -1; pointer-events: none; overflow: hidden; }
  .sky span { position: absolute; }
  .land { position: absolute; bottom: 0; width: 100%; height: min(60vh, 26rem); }
  .sun { right: 3%; top: 4.5rem; font-size: 4.5rem; animation: spin 24s linear infinite; }
  .drift { left: -12vw; font-size: 4rem; opacity: 0.8; animation: drift 60s linear infinite; }
  .balloon { top: 105%; font-size: 3rem; animation: rise 28s linear infinite; }
  @keyframes drift { to { transform: translateX(125vw); } }
  @keyframes rise { 50% { margin-left: 2rem; } to { transform: translateY(-125vh); } }
  @keyframes spin { to { transform: rotate(360deg); } }
  .far { font-size: 7rem; opacity: 0.45; animation-duration: 120s; }
  .halo { position: absolute; border-radius: 50%; pointer-events: none; }
  .h1 { right: -8rem; top: -4rem; width: 28rem; height: 28rem; background: radial-gradient(circle, rgb(255 240 160 / 0.8), rgb(255 240 160 / 0) 65%); }
  .h2 { left: -10rem; top: 30%; width: 30rem; height: 30rem; background: radial-gradient(circle, rgb(255 190 230 / 0.45), rgb(255 190 230 / 0) 65%); }
  @media (prefers-reduced-motion: reduce) { .sky span { animation: none !important; } .drift { left: 70%; } }
  @media print { .sky { display: none; } }
</style>
