<script lang="ts">
  /**
   * Pip, l'oiseau du nid. Niveaux 0 à 4 : œuf → explorateur ; ensuite il gagne un accessoire
   * par niveau, puis change de couleur sans limite.
   */
  let { level, size = 120, happy = false, girl = false }: { level: number; size?: number; happy?: boolean; girl?: boolean } = $props();

  const stage = $derived(Math.min(level, 4));
  const PLUMAGE = $derived(girl ? ['#ff8fbd', '#b77cf0', '#ff7a9c', '#46c28e', '#ffb22e'] : ['#5ab4f0', '#b77cf0', '#46c28e', '#ff7a9c', '#ffb22e']);
  const plumage = $derived(PLUMAGE[Math.max(0, level - 9) % PLUMAGE.length]);
</script>

<svg class="mascot" class:happy viewBox="0 0 120 120" width={size * (1 + Math.min(level, 10) * 0.025)} height={size * (1 + Math.min(level, 10) * 0.025)} aria-hidden="true">
  {#if level >= 7}<path d="M34 54 L12 100 Q60 88 108 100 L86 54 Z" fill="#e0455e" />{/if}
  {#if stage === 0}
    <ellipse cx="60" cy="62" rx="27" ry="34" fill="#fffaf0" stroke="#e0b96a" stroke-width="3" />
    <circle cx="50" cy="56" r="4" fill="#ffd36b" /><circle cx="68" cy="72" r="6" fill="#ffd36b" />
  {:else}
    {@const body = stage >= 3 ? plumage : '#ffd23f'}
    <circle cx="60" cy={stage === 1 ? 62 : 58} r={stage === 1 ? 24 : 34} fill={body} />
    {#if stage >= 2}
      <g class="wing left"><ellipse cx="27" cy="66" rx="9" ry="17" fill={body} transform="rotate(30 27 66)" /></g>
      <g class="wing right"><ellipse cx="93" cy="66" rx="9" ry="17" fill={body} transform="rotate(-30 93 66)" /></g>
    {/if}
    {#if stage >= 3}<ellipse cx="60" cy="72" rx="20" ry="17" fill="#fff4d6" />{/if}
    {#each [49, 71] as x (x)}
      {#if happy}
        <path d="M{x - 6} 54 q6 -8 12 0" fill="none" stroke="#2b2a4c" stroke-width="3.5" stroke-linecap="round" />
      {:else}
        <g class="eye"><circle cx={x} cy="52" r="5.5" fill="#2b2a4c" /><circle cx={x + 2} cy="50" r="1.8" fill="#fff" /></g>
      {/if}
    {/each}
    <path d="M52 62 L68 62 L60 73 Z" fill="#ff8a3d" />
    <circle cx="40" cy="64" r="5" fill="#ff9aa2" opacity="0.7" /><circle cx="80" cy="64" r="5" fill="#ff9aa2" opacity="0.7" />
    {#if stage === 1}
      <path d="M33 66 l9 9 9-9 9 9 9-9 9 9 9-9 q0 34 -27 34 t-27 -34z" fill="#fffaf0" stroke="#e0b96a" stroke-width="3" />
    {/if}
    {#if stage >= 4}
      <path d="M36 30 q24 -30 48 0 z" fill="#c8874a" /><rect x="28" y="28" width="64" height="7" rx="3.5" fill="#a86a33" />
    {/if}
  {/if}
  {#if girl && stage >= 1}
    <path d="M44 48 l-5 -4 M49 45 l-1 -6 M76 48 l5 -4 M71 45 l1 -6" stroke="#2b2a4c" stroke-width="2.5" stroke-linecap="round" />
  {/if}
  {#if girl}
    <!-- Le nœud se pose sur la tête (ou sur l'œuf) sans cacher les accessoires. -->
    <g transform="translate(86 34) rotate(20)" fill="#ff5fa2" stroke="#d13f80" stroke-width="1.5">
      <path d="M0 0 L-15 -9 L-15 9 Z M0 0 L15 -9 L15 9 Z" /><circle r="4.5" />
    </g>
  {/if}
  {#if level >= 5}<path d="M36 82 q24 12 48 0 l-3 10 q-21 9 -42 0z M74 88 l10 18 -10 2 -6 -18z" fill="#ff5a5f" />{/if}
  {#if level >= 6}
    <g fill="none" stroke="#2b2a4c" stroke-width="3">
      <circle cx="49" cy="52" r="10" /><circle cx="71" cy="52" r="10" /><path d="M59 52h2" />
    </g>
  {/if}
  {#if level >= 8}<path d="M42 24 L40 4 L50 14 L60 0 L70 14 L80 4 L78 24 Z" fill="#ffd23f" stroke="#e09b00" stroke-width="2.5" />{/if}
  {#if level >= 9}
    <path d="M94 66 Q104 46 104 34" fill="none" stroke="#2b2a4c" stroke-width="1.5" /><ellipse cx="104" cy="20" rx="12" ry="15" fill="#ff7a59" />
  {/if}
  {#if level >= 10}
    <circle cx="60" cy="90" r="9" fill="#ffd23f" stroke="#e09b00" stroke-width="2" /><text x="60" y="94" text-anchor="middle" font-size="11" fill="#2b2a4c">{level}</text>
  {/if}
  <path d="M14 96 q46 26 92 0 q-6 20 -46 20 t-46 -20z" fill="#c99650" />
  <path d="M18 100 q42 16 84 -2 M24 108 q36 10 72 -4" fill="none" stroke="#9c6f32" stroke-width="2.5" stroke-linecap="round" />
</svg>

<style>
  .mascot { animation: float 3s ease-in-out infinite; overflow: visible; }
  .happy { animation: jump 0.6s ease-out 2; }
  .eye { animation: blink 4s infinite; transform-origin: 60px 52px; }
  .wing { animation: flap 1.6s ease-in-out infinite; }
  .wing.left { transform-origin: 32px 56px; }
  .wing.right { transform-origin: 88px 56px; animation-name: flap-right; }
  @keyframes blink { 93%, 97% { transform: scaleY(1); } 95% { transform: scaleY(0.1); } }
  @keyframes flap { 50% { transform: rotate(18deg); } }
  @keyframes flap-right { 50% { transform: rotate(-18deg); } }
  @keyframes float { 50% { transform: translateY(-5px); } }
  @keyframes jump { 40% { transform: translateY(-18px) scale(1.08); } }
</style>
