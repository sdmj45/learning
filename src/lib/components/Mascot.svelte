<script lang="ts">
  /** Pip, l'oiseau du nid : il grandit avec les étoiles (0 = œuf … 4 = explorateur). */
  let { stage, size = 120, happy = false }: { stage: number; size?: number; happy?: boolean } = $props();
</script>

<svg class="mascot" class:happy viewBox="0 0 120 120" width={size} height={size} aria-hidden="true">
  {#if stage === 0}
    <ellipse cx="60" cy="62" rx="27" ry="34" fill="#fffaf0" stroke="#e0b96a" stroke-width="3" />
    <circle cx="50" cy="56" r="4" fill="#ffd36b" /><circle cx="68" cy="72" r="6" fill="#ffd36b" />
  {:else}
    {@const body = stage >= 3 ? '#5ab4f0' : '#ffd23f'}
    <circle cx="60" cy={stage === 1 ? 62 : 58} r={stage === 1 ? 24 : 34} fill={body} />
    {#if stage >= 2}
      <ellipse cx="27" cy="66" rx="9" ry="17" fill={body} transform="rotate(30 27 66)" />
      <ellipse cx="93" cy="66" rx="9" ry="17" fill={body} transform="rotate(-30 93 66)" />
    {/if}
    {#if stage >= 3}<ellipse cx="60" cy="72" rx="20" ry="17" fill="#fff4d6" />{/if}
    {#each [49, 71] as x (x)}
      {#if happy}
        <path d="M{x - 6} 54 q6 -8 12 0" fill="none" stroke="#2b2a4c" stroke-width="3.5" stroke-linecap="round" />
      {:else}
        <circle cx={x} cy="52" r="5.5" fill="#2b2a4c" /><circle cx={x + 2} cy="50" r="1.8" fill="#fff" />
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
  <path d="M14 96 q46 26 92 0 q-6 20 -46 20 t-46 -20z" fill="#c99650" />
  <path d="M18 100 q42 16 84 -2 M24 108 q36 10 72 -4" fill="none" stroke="#9c6f32" stroke-width="2.5" stroke-linecap="round" />
</svg>

<style>
  .mascot { animation: float 3s ease-in-out infinite; overflow: visible; }
  .happy { animation: jump 0.6s ease-out 2; }
  @keyframes float { 50% { transform: translateY(-5px); } }
  @keyframes jump { 40% { transform: translateY(-18px) scale(1.08); } }
</style>
