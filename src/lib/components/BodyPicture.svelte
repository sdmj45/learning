<script lang="ts">
  /** Schéma simple dessiné pour l'application : la partie nommée est mise en couleur. */
  let { part, size = 190 }: { part: string; size?: number } = $props();
  const TEETH = ['incisives', 'molaires', 'canines'];
  // Rangée de dix dents : les incisives au milieu, puis les canines, puis les molaires.
  const kind = (i: number) => (i >= 3 && i <= 6 ? 'incisives' : i === 2 || i === 7 ? 'canines' : 'molaires');
</script>

{#if TEETH.includes(part)}
  <svg viewBox="0 0 120 90" width={size * 1.3} height={size} aria-hidden="true">
    <path d="M6 30 Q60 -8 114 30 Q118 72 60 86 Q2 72 6 30z" fill="#b8404e" stroke="#e2727c" stroke-width="7" />
    {#each { length: 10 } as _, i (i)}
      {@const x = 13 + i * 9.6}
      {@const on = kind(i) === part}
      <path
        d={kind(i) === 'canines' ? `M${x} 24 h8 v13 l-4 9 -4 -9z` : kind(i) === 'molaires' ? `M${x} 27 h8.6 v15 q-4.3 5 -8.6 0z` : `M${x} 22 h8 v19 q-4 3 -8 0z`}
        fill={on ? '#ffd23f' : '#fff'}
        stroke={on ? '#d97706' : '#cbd5e1'}
        stroke-width={on ? 2 : 1}
      />
    {/each}
  </svg>
{:else}
  <svg viewBox="0 0 100 160" width={size * 0.65} height={size} aria-hidden="true">
    <g fill={part === 'peau' ? '#ff9f7a' : '#ffe0c2'} stroke={part === 'peau' ? '#e2502f' : '#d9a77c'} stroke-width={part === 'peau' ? 3.5 : 1.5}>
      <circle cx="50" cy="22" r="18" />
      <path d="M34 42 Q50 36 66 42 L84 88 L76 92 L65 66 L64 96 L68 154 L55 154 L50 108 L45 154 L32 154 L36 96 L35 66 L24 92 L16 88z" />
    </g>
    {#if part === 'cerveau'}
      <path d="M37 20 q-2 -12 13 -12 q15 0 13 12 q1 8 -8 7 q-5 4 -10 0 q-9 1 -8 -7z" fill="#ff7aa2" stroke="#c2406a" stroke-width="1.5" />
      <path d="M44 14 q5 3 2 8 M54 12 q-4 4 2 9" fill="none" stroke="#c2406a" />
    {:else if part === 'crane'}
      <path d="M36 22 a14 14 0 1 1 28 0 q0 7 -5 9 v6 h-18 v-6 q-5 -2 -5 -9z" fill="#fff" stroke="#e2502f" stroke-width="2.5" />
      <circle cx="44" cy="23" r="3.5" fill="#64748b" /><circle cx="56" cy="23" r="3.5" fill="#64748b" />
    {:else if part === 'coeur'}
      <path d="M53 70 C42 62 40 53 47 52 q4 0 6 4 q2 -4 6 -4 c7 1 5 10 -6 18z" fill="#e5383b" />
    {:else if part === 'poumons'}
      <g fill="#ff8fa3" stroke="#c2406a"><path d="M47 50 q-13 4 -10 28 q8 3 10 -4z" /><path d="M53 50 q13 4 10 28 q-8 3 -10 -4z" /></g>
      <path d="M50 40 v22" stroke="#c2406a" stroke-width="2.5" />
    {:else if part === 'foie'}
      <path d="M36 70 q16 -7 26 1 q-6 14 -20 12 q-7 -3 -6 -13z" fill="#a0522d" />
    {:else if part === 'estomac'}
      <path d="M50 60 v10 q12 -5 12 8 q-2 11 -18 9 l1 -6 q11 2 9 -5 q-2 -4 -8 1 z" fill="#f4845f" stroke="#c2562f" stroke-width="1.5" />
    {:else if part === 'reins'}
      <g fill="#9d4edd"><path d="M41 74 q-7 8 0 16 q6 0 3 -7 q3 -9 -3 -9z" /><path d="M59 74 q7 8 0 16 q-6 0 -3 -7 q-3 -9 3 -9z" /></g>
    {:else if part === 'intestins'}
      <path d="M40 80 h19 q6 4 0 7 h-17 q-6 4 0 7 h18 q4 5 -3 7 h-9" fill="none" stroke="#f4845f" stroke-width="5" stroke-linecap="round" />
    {:else if part === 'squelette' || part === 'cotes' || part === 'bassin' || part === 'femur' || part === 'os'}
      <g fill="none" stroke-linecap="round" stroke="#fff" stroke-width="4">
        {#if part === 'squelette'}<circle cx="50" cy="21" r="10" /><path d="M50 36 v58 M36 50 L20 86 M64 50 L80 86" />{/if}
      </g>
      <g fill="none" stroke="#e2502f" stroke-width="3.5" stroke-linecap="round">
        {#if part === 'squelette' || part === 'cotes'}
          <path d="M50 48 v30 M50 52 q-13 0 -13 8 M50 52 q13 0 13 8 M50 61 q-13 0 -13 8 M50 61 q13 0 13 8 M50 70 q-11 0 -11 7 M50 70 q11 0 11 7" />
        {/if}
        {#if part === 'squelette' || part === 'bassin'}<path d="M38 90 q12 16 24 0 q-12 -5 -24 0z" />{/if}
        {#if part === 'squelette' || part === 'femur'}<path d="M42 100 L39 124 M58 100 L61 124" stroke-width="5" />{/if}
        {#if part === 'squelette'}<path d="M39 128 L38 150 M61 128 L62 150" />{/if}
        {#if part === 'os'}<path d="M66 50 L78 84" stroke-width="7" /><circle cx="65" cy="48" r="3" /><circle cx="79" cy="87" r="3" />{/if}
      </g>
    {:else if part === 'muscle'}
      <g fill="#e5383b"><ellipse cx="70" cy="60" rx="7" ry="14" transform="rotate(-24 70 60)" /><ellipse cx="30" cy="60" rx="7" ry="14" transform="rotate(24 30 60)" /></g>
    {:else if part === 'articulation'}
      <g fill="none" stroke="#64748b" stroke-width="4"><path d="M41 112 L40 126 M40 134 L39 148 M59 112 L60 126 M60 134 L61 148" /></g>
      <g fill="#ffd23f" stroke="#d97706" stroke-width="2"><circle cx="40" cy="130" r="6" /><circle cx="60" cy="130" r="6" /><circle cx="72" cy="68" r="5" /><circle cx="28" cy="68" r="5" /></g>
    {:else if part === 'veine'}
      <path d="M50 62 q14 -8 20 4 q6 12 10 20 M50 62 q-14 -8 -20 4 q-6 12 -10 20 M50 62 v34 q6 20 9 52 M50 96 q-6 20 -9 52" fill="none" stroke="#2563eb" stroke-width="2.5" />
    {:else if part === 'nerfs'}
      <path d="M50 28 v72 M50 48 L22 86 M50 48 L78 86 M50 100 L40 150 M50 100 L60 150 M50 64 l-10 6 M50 64 l10 6" fill="none" stroke="#f59e0b" stroke-width="2.5" />
      <circle cx="50" cy="22" r="9" fill="#f59e0b" />
    {/if}
  </svg>
{/if}
