<script lang="ts">
  import { accessory, placement } from '../../engine/shop';
  import { growth, tierOf } from '$lib/fun';
  /**
   * Couyaya, le canard du nid (béret rouge, lunettes de soleil, cœur turquoise). Niveaux 0 à 4 : œuf → éclosion →
   * caneton → béret → lunettes de soleil ; ensuite écharpe, cape, couronne et ballon, puis le béret change de couleur sans limite.
   */
  let { level, size = 120, happy = false, girl = false, worn = [], levelUp = false, action = '', badge = true }: { badge?: boolean; level: number; size?: number; happy?: boolean; girl?: boolean; worn?: string[]; levelUp?: boolean; action?: string } = $props();

  const stage = $derived(Math.min(level, 4));
  const BERET = ['#e63946', '#b77cf0', '#2ea8e0', '#46c28e', '#ffb22e'];
  const beret = $derived(BERET[Math.max(0, level - 9) % BERET.length]);
  const OUT = '#c9d3e3';
  /** Images 3D (static/clay) : 1 œuf, 2 caneton, 3 béret, 4 lunettes, 5 écharpe, 6 cape, 7 couronne. Sans image, le dessin SVG sert de repli. */
  const STAGE = [1, 2, 2, 3, 4, 5, 6, 7];
  const art = $derived(STAGE[Math.min(level, 7)]);
  let broken = $state(false);
  const dress = $derived(worn.flatMap((id) => { const p = placement(id, art); return p ? [{ id, ...p }] : []; }));
  const items = $derived(worn.flatMap((id) => { const x = accessory(id); return x ? [x] : []; }));
  const aura = $derived(items.find((x) => x.kind === 'aura'));
  const scene = $derived(items.find((x) => x.kind === 'scene'));
  const frame = $derived(items.find((x) => x.kind === 'frame'));
  const buddy = $derived(items.find((x) => x.kind === 'pet'));
  /** Planche d'images de l'action en cours (dance, flip, spin ou jump). */
  const move = $derived(action.startsWith('move-') ? action.slice(5) : '');
  const px = $derived(size * growth(level));
  const tier = $derived(tierOf(level));
</script>

{#if !broken}
  <span class="clay" class:happy class:levelup={levelUp} class:acting={!!move} class:spin={aura?.spin && !aura.img} class:halo={!!aura && !aura.img} class:tier1={!aura && tier === 1} class:tier2={!aura && tier === 2} class:tier3={!aura && tier === 3} style:width="{px}px" style:height="{px}px" style:--glow={aura?.glow}>
    {#if frame?.img}<img class="frame" src="/clay/{frame.img}.webp" alt="" draggable="false" />{:else if frame}<i class="ring" style:background={frame.bg}></i>{/if}
    {#if aura?.img}<img class="aurimg" src="/clay/{aura.img}.webp" alt="" draggable="false" />{/if}
    {#if scene}<i class="scene" style:background={scene.bg}></i>{/if}
    {#each dress.filter((d) => d.behind) as d (d.id)}<img class="gear" src="/clay/acc-{d.art}.webp" style:filter={d.filter} alt="" style:left="{d.left}%" style:top="{d.top}%" style:width="{d.width}%" draggable="false" />{/each}
    <img class="mascot art" src="/clay/couyaya-{art}.webp" alt="" width={px} height={px} draggable="false" onerror={() => (broken = true)} />
    {#each dress.filter((d) => !d.behind) as d (d.id)}<img class="gear" src="/clay/acc-{d.art}.webp" style:filter={d.filter} alt="" style:left="{d.left}%" style:top="{d.top}%" style:width="{d.width}%" draggable="false" />{/each}
    {#if move}<i class="actspr" style:background-image="url(/clay/action-{move}.webp)"></i>{/if}
    {#if tier >= 2 && !aura}<b class="spark s1" aria-hidden="true">✨</b><b class="spark s2" aria-hidden="true">✨</b>{/if}
    {#if buddy}<img class="buddy" src="/clay/{buddy.emoji}.webp" alt="" draggable="false" />{/if}
    {#if badge && level >= 8}<b class="lv">{level}</b>{/if}
  </span>
{:else}

<svg class="mascot" class:happy viewBox="0 0 120 120" width={size * (1 + Math.min(level, 10) * 0.025)} height={size * (1 + Math.min(level, 10) * 0.025)} aria-hidden="true">
  {#if level >= 7}<path d="M34 58 L12 102 Q60 90 108 102 L86 58 Z" fill="#1d3461" />{/if}
  {#if stage === 0}
    <ellipse cx="60" cy="62" rx="27" ry="34" fill="#fffaf0" stroke="#e0b96a" stroke-width="3" />
    <circle cx="50" cy="56" r="4" fill="#ffd36b" /><circle cx="68" cy="72" r="6" fill="#ffd36b" />
  {:else}
    <!-- pattes -->
    {#if stage >= 2}<ellipse cx="46" cy="104" rx="11" ry="4.5" fill="#ffa51f" /><ellipse cx="74" cy="104" rx="11" ry="4.5" fill="#ffa51f" />{/if}
    <!-- corps -->
    <ellipse cx="60" cy={stage === 1 ? 76 : 80} rx={stage === 1 ? 24 : 30} ry={stage === 1 ? 20 : 25} fill="#fff" stroke={OUT} stroke-width="2.5" />
    {#if stage >= 2}
      <g class="wing left"><ellipse cx="29" cy="82" rx="9" ry="17" fill="#f4f8ff" stroke={OUT} stroke-width="2" transform="rotate(25 29 82)" /></g>
      <g class="wing right"><ellipse cx="91" cy="82" rx="9" ry="17" fill="#f4f8ff" stroke={OUT} stroke-width="2" transform="rotate(-25 91 82)" /></g>
      <!-- cœur turquoise -->
      <path d="M60 100 C40 88 44 74 54 76 C58 77 60 80 60 80 C60 80 62 77 66 76 C76 74 80 88 60 100Z" fill="#1fbfa8" />
      <circle cx="60" cy="84" r="4" fill="none" stroke="#fff" stroke-width="2.2" />
    {/if}
    <!-- tête -->
    <circle cx="60" cy="48" r={stage === 1 ? 24 : 30} fill="#fff" stroke={OUT} stroke-width="2.5" />
    {#each [50, 70] as x (x)}
      {#if stage < 4}
        {#if happy}
          <path d="M{x - 5} 44 q5 -7 10 0" fill="none" stroke="#2b2a4c" stroke-width="3.2" stroke-linecap="round" />
        {:else}
          <g class="eye"><circle cx={x} cy="44" r="4.8" fill="#2b2a4c" /><circle cx={x + 1.8} cy="42" r="1.6" fill="#fff" /></g>
        {/if}
      {/if}
    {/each}
    {#if stage >= 4}
      <!-- lunettes de soleil -->
      <rect x="39" y="37" width="19" height="14" rx="6" fill="#1d3461" /><rect x="62" y="37" width="19" height="14" rx="6" fill="#1d3461" />
      <path d="M58 41 h4" stroke="#1d3461" stroke-width="3" /><circle cx="45" cy="41" r="2" fill="#fff" opacity="0.7" /><circle cx="68" cy="41" r="2" fill="#fff" opacity="0.7" />
    {/if}
    <!-- bec -->
    <ellipse cx="60" cy="58" rx="14" ry="7" fill="#ffa51f" />
    {#if happy}<path d="M49 59 q11 10 22 0 q-11 3 -22 0z" fill="#e0452e" />{:else}<ellipse cx="60" cy="63" rx="9" ry="3.5" fill="#ff7a1a" />{/if}
    <circle cx="38" cy="56" r="4.5" fill="#ff9aa2" opacity="0.6" /><circle cx="82" cy="56" r="4.5" fill="#ff9aa2" opacity="0.6" />
    <!-- béret -->
    {#if stage >= 3 && level < 8}
      <g transform="rotate(-12 60 26)">
        <ellipse cx="60" cy="26" rx="26" ry="11" fill={beret} /><rect x="58" y="12" width="4" height="7" rx="2" fill="#1d3461" />
      </g>
    {/if}
  {/if}
  {#if girl && stage >= 1}
    <path d="M44 38 l-5 -4 M49 35 l-1 -6 M76 38 l5 -4 M71 35 l1 -6" stroke="#2b2a4c" stroke-width="2.5" stroke-linecap="round" />
  {/if}
  {#if girl}
    <g transform="translate(88 28) rotate(20)" fill="#ff5fa2" stroke="#d13f80" stroke-width="1.5">
      <path d="M0 0 L-15 -9 L-15 9 Z M0 0 L15 -9 L15 9 Z" /><circle r="4.5" />
    </g>
  {/if}
  {#if level >= 5}<path d="M38 74 q22 12 44 0 l-3 9 q-19 8 -38 0z M72 80 l10 16 -10 2 -6 -16z" fill="#ff5a5f" />{/if}
  {#if level >= 8}<path d="M42 22 L40 2 L50 12 L60 -2 L70 12 L80 2 L78 22 Z" fill="#ffd23f" stroke="#e09b00" stroke-width="2.5" />{/if}
  {#if level >= 9}
    <path d="M96 66 Q106 46 106 34" fill="none" stroke="#2b2a4c" stroke-width="1.5" /><ellipse cx="106" cy="20" rx="12" ry="15" fill="#ff7a59" />
  {/if}
  {#if level >= 10}
    <circle cx="60" cy="96" r="9" fill="#ffd23f" stroke="#e09b00" stroke-width="2" /><text x="60" y="100" text-anchor="middle" font-size="11" fill="#2b2a4c">{level}</text>
  {/if}
  <path d="M14 104 q46 20 92 0 q-6 14 -46 14 t-46 -14z" fill="#c99650" />
  <path d="M18 107 q42 12 84 -2" fill="none" stroke="#9c6f32" stroke-width="2.5" stroke-linecap="round" />
</svg>
{/if}

<style>
  .clay { position: relative; display: inline-block; }
  .tier1 { filter: drop-shadow(0 0 8px #ffd23f88); }
  .tier2 { filter: drop-shadow(0 0 10px #ffd23fcc); }
  .tier3 { animation: glowcycle 4s linear infinite; }
  .clay > .spark { position: absolute; font-size: 1.1rem; z-index: 3; animation: twink 1.8s ease-in-out infinite; }
  .s1 { left: -4%; top: 10%; }
  .s2 { right: -4%; top: 30%; animation-delay: -0.9s; }
  @keyframes twink { 50% { transform: scale(1.4) rotate(20deg); opacity: 0.55; } }
  .levelup { animation: levelup 2.2s ease-out 1; }
  @keyframes levelup { 0% { transform: scale(0.6); filter: brightness(2); } 40% { transform: scale(1.25); filter: drop-shadow(0 0 22px #ffd23f) brightness(1.4); } 70% { transform: scale(0.95); } 100% { transform: scale(1); } }
  .ring { position: absolute; inset: -6%; border-radius: 50%; z-index: 0; -webkit-mask: radial-gradient(farthest-side, transparent calc(100% - 7px), #000 calc(100% - 6px)); mask: radial-gradient(farthest-side, transparent calc(100% - 7px), #000 calc(100% - 6px)); filter: drop-shadow(0 0 4px rgb(255 255 255 / 0.8)); }
  /* Pendant un mouvement acheté, la planche d'images remplace Couyaya (8 images, sans accessoires). */
  .acting > .art, .acting > .gear, .acting > .buddy { visibility: hidden; }
  .clay > i.actspr { position: absolute; inset: 0; z-index: 2; background-size: 800% 100%; background-repeat: no-repeat; animation: frames 0.9s infinite; animation-timing-function: steps(1, end); }
  @keyframes frames { 0% { background-position: 0 0; } 12.5% { background-position: 14.286% 0; } 25% { background-position: 28.571% 0; } 37.5% { background-position: 42.857% 0; } 50% { background-position: 57.143% 0; } 62.5% { background-position: 71.429% 0; } 75% { background-position: 85.714% 0; } 87.5%, 100% { background-position: 100% 0; } }
  .scene { position: absolute; inset: -6%; border-radius: 50%; z-index: 0; opacity: 0.9; }
  .clay > :not(.scene) { position: relative; z-index: 1; }
  .clay > .gear { position: absolute; }
  .clay > .frame, .clay > .aurimg { position: absolute; z-index: 0; pointer-events: none; height: auto; }
  .clay > .frame { left: -8%; top: -8%; width: 116%; }
  .clay > .aurimg { left: -16%; top: -16%; width: 132%; opacity: 0.9; }

  .clay > .buddy { position: absolute; left: -24%; bottom: 2%; width: 38%; height: auto; z-index: 2; filter: drop-shadow(0 3px 3px rgb(0 0 0 / 0.25)); }
  .halo { filter: drop-shadow(0 0 6px var(--glow)) drop-shadow(0 0 16px var(--glow)); }
  .spin { animation: glowcycle 4s linear infinite; }
  @keyframes glowcycle {
    0%, 100% { filter: drop-shadow(0 0 6px #ff5fa2) drop-shadow(0 0 16px #ff5fa2); }
    25% { filter: drop-shadow(0 0 6px #ffd23f) drop-shadow(0 0 16px #ffd23f); }
    50% { filter: drop-shadow(0 0 6px #46c28e) drop-shadow(0 0 16px #46c28e); }
    75% { filter: drop-shadow(0 0 6px #4aa8ff) drop-shadow(0 0 16px #4aa8ff); }
  }
  .gear { position: absolute; height: auto; pointer-events: none; filter: drop-shadow(0 2px 2px rgb(0 0 0 / 0.2)); }
  .art { display: block; width: 100%; height: 100%; object-fit: contain; filter: drop-shadow(0 4px 4px rgb(0 0 0 / 0.18)); }
  .lv { position: absolute; right: 0; bottom: 4%; min-width: 1.5em; padding: 0 0.35em; border-radius: 999px; background: #ffd23f; border: 2px solid #e09b00; color: #2b2a4c; font-size: 0.8rem; text-align: center; }
  .mascot { animation: float 3s ease-in-out infinite; overflow: visible; }
  .happy { animation: jump 0.6s ease-out 2; }
  .eye { animation: blink 4s infinite; transform-origin: 60px 44px; }
  .wing { animation: flap 1.6s ease-in-out infinite; }
  .wing.left { transform-origin: 32px 70px; }
  .wing.right { transform-origin: 88px 70px; animation-name: flap-right; }
  @keyframes blink { 93%, 97% { transform: scaleY(1); } 95% { transform: scaleY(0.1); } }
  @keyframes flap { 50% { transform: rotate(18deg); } }
  @keyframes flap-right { 50% { transform: rotate(-18deg); } }
  @keyframes float { 50% { transform: translateY(-5px); } }
  @keyframes jump { 40% { transform: translateY(-18px) scale(1.08); } }
</style>
