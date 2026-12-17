<script lang="ts">
  import { onMount } from 'svelte';
  import { subjectJourney } from '../../engine/journey';
  import { isOn, isOptional, nextMixedIndex, type SubjectPrefs } from '../../engine/subjectPlan';
  import type { Attempt } from '../../engine/types';
  import type { Activity } from '$lib/content';
  import { subjects } from '$lib/content';
  import { t } from '$lib/i18n';
  import { goto } from '$app/navigation';
  import { seasonOf } from '../../engine/season';
  import Mascot from './Mascot.svelte';
  import E from './E.svelte';
  import { chosen } from '../../engine/shop';
  import { endlessId, endlessLevel, endlessProgress } from '$lib/endless';
  import { growth } from '$lib/fun';
  import type { Placed } from '$lib/scene3d';

  let { activities, attempts, childId, petLevel, girl, prefs, still = false, worn = [] }: { activities: Activity[]; attempts: Attempt[]; childId: string; petLevel: number; girl: boolean; prefs?: SubjectPrefs; still?: boolean; worn?: string[] } = $props();

  const ICON: Record<string, string> = { math: '📐', french: '📖', geography: '🌍', emc: '⚖️', chinese: '🀄', english: '👑', science: '🔬', history: '🏰' };
  const TREES = ['🌳', '🌲', '🌴', '🌷', '🍄'];
  /** Position (%) des îles sur la carte, de la première matière à la dernière ; le chemin les relie dans l'ordre. */
  const SPOTS = [
    { x: 50, y: 4 },
    { x: 16, y: 17 },
    { x: 84, y: 17 },
    { x: 28, y: 38 },
    { x: 72, y: 38 },
    { x: 14, y: 60 },
    { x: 86, y: 60 },
    /** Matière facultative (chinois), plus petite, sous Couyaya. */
    { x: 50, y: 72, small: true }
  ] as { x: number; y: number; small?: boolean }[];

  const map = $derived(subjectJourney(activities, attempts, (a) => !!(a as { optional?: boolean }).optional));
  /** Les sept matières de base, puis les matières facultatives (chinois) seulement si le parent les a activées et qu'elles ont des niveaux : le chinois a sa petite île sous Couyaya. */
  const shownSubjects = $derived([
    ...subjects.filter((s) => !isOptional(s)),
    ...subjects.filter((s) => isOptional(s) && isOn(prefs, s) && map.levels.some((l) => l.activity.subject === s))
  ]);
  const islands = $derived(
    shownSubjects.map((s, i) => {
      const levels = map.levels.filter((l) => l.activity.subject === s);
      const done = levels.filter((l) => l.done).length;
      const locked = !isOn(prefs, s) || levels.length === 0;
      const complete = levels.length > 0 && done === levels.length;
      // Île terminée : elle continue avec des niveaux sans fin, un niveau et une barre de progression qui repartent à chaque fois.
      const lvl = complete ? endlessLevel(attempts, s) : 0;
      return { id: s, spot: SPOTS[i % SPOTS.length], total: levels.length, done, locked, complete, stars: levels.length ? Math.ceil((done / levels.length) * 3) : 0, lvl, progress: complete ? endlessProgress(attempts, s) : 0 };
    })
  );
  const theme = $derived(chosen(worn, 'theme')?.id);
  const dance = $derived(chosen(worn, 'move')?.id);
  /** Toucher Couyaya le fait danser (si un mouvement est choisi). */
  let acting = $state('');
  const perform = () => {
    if (!dance || acting) return;
    acting = dance;
    setTimeout(() => (acting = ''), 2500);
  };
  const nextIndex = $derived(nextMixedIndex(map.levels, map.firstUndone, attempts, prefs));
  const next = $derived(map.levels[nextIndex]);

  /** Images de remplacement facultatives : static/world/bg.webp et static/world/island-<matière>.webp (voir docs/world-map.md). */
  /** L'éducation civique n'a pas d'île dédiée : elle prend l'île « art ». */
  const season = seasonOf(new Date());
  const artOf = (id: string) => (id === 'emc' ? 'civics' : id === 'chinese' ? 'art' : id);
  let have = $state<Record<string, boolean>>({});
  onMount(() => {
    for (const key of ['bg', ...subjects.map((s) => `island-${artOf(s)}`)]) {
      const img = new Image();
      img.onload = () => (have[key] = true);
      img.src = `/world/${key}.webp`;
    }
  });
  const reduced = $derived(still || (typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches));

  /** Vraie scène 3D ; sinon (animations réduites, appareil trop lent ou sans WebGL) la carte dessinée reste. */
  const SLOW = 'learnnest-3d-off';
  let canvas = $state<HTMLCanvasElement>();
  let solid = $state(false);
  let placed = $state.raw<Record<string, Placed>>({});
  let world: { turn(delta: number): void; fly(id: string): void; dispose(): void } | undefined;
  const stop = () => {
    world?.dispose();
    world = undefined;
    solid = false;
    placed = {};
  };

  $effect(() => {
    const target = canvas;
    if (!target || reduced || have.bg || sessionStorage.getItem(SLOW)) return;
    const spots = islands.map((i) => ({ id: i.id, x: i.spot.x / 100, y: i.spot.y / 100, locked: i.locked, complete: i.complete }));
    let gone = false;
    void import('$lib/scene3d')
      .then(({ createWorld }) => {
        if (gone) return;
        world = createWorld(
          target,
          spots,
          (list) => {
            placed = Object.fromEntries(list.map((p) => [p.id, p]));
            solid = true;
          },
          () => {
            sessionStorage.setItem(SLOW, '1');
            stop();
          }
        );
      })
      .catch(stop);
    return () => {
      gone = true;
      stop();
    };
  });

  /** Glisser le doigt tourne la vue ; après un glissement, l'appui n'ouvre pas l'île. */
  let from: number | undefined;
  let moved = 0;
  const down = (e: PointerEvent) => ((from = e.clientX), (moved = 0));
  function move(e: PointerEvent) {
    if (from === undefined || !world) return;
    moved += Math.abs(e.clientX - from);
    world.turn((e.clientX - from) * 0.004);
    from = e.clientX;
  }
  const up = () => (from = undefined);
  /** Vrai pendant le passage vers une île. */
  let leaving = $state(false);
  let timer: ReturnType<typeof setTimeout> | undefined;
  onMount(() => () => clearTimeout(timer));
  const guard = (e: MouseEvent) => {
    const dragged = moved > 12;
    moved = 0;
    if (dragged || leaving) return e.preventDefault();
    const link = (e.target as Element).closest<HTMLAnchorElement>('a.island');
    if (!link || !world || !solid) return;
    e.preventDefault();
    leaving = true;
    world.fly(link.dataset.id!);
    timer = setTimeout(() => void goto(link.getAttribute('href')!), 650);
  };
  const at = (id: string, spot: { x: number; y: number }) => {
    const p = placed[id];
    return p ? `left:${p.x * 100}%; top:${p.y * 100}%` : `left:${spot.x}%; top:${spot.y}%`;
  };
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions, a11y_click_events_have_key_events -->
<section class="world" class:solid class:leaving onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up} onpointerleave={up} onclickcapture={guard} class:still={reduced} class:photo={have.bg} data-theme={theme} style:background-image={have.bg ? 'url(/world/bg.webp)' : undefined} aria-label={t('world.title')}>
  <i class="sun" aria-hidden="true"></i>
  <canvas bind:this={canvas} aria-hidden="true"></canvas>
  <i class="cloud c1" aria-hidden="true"></i>
  <i class="cloud c2" aria-hidden="true"></i>
  <i class="cloud c3" aria-hidden="true"></i>

  <svg class="paths" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    {#each islands.slice(0, -1) as a, i (a.id)}
      {@const b = islands[i + 1]}
      <path d="M {a.spot.x} {a.spot.y + 8} Q {(a.spot.x + b.spot.x) / 2} {(a.spot.y + b.spot.y) / 2 + 12} {b.spot.x} {b.spot.y + 8}" />
    {/each}
  </svg>

  {#each islands as isl, n (isl.id)}
    <svelte:element
      this={isl.locked ? 'div' : 'a'}
      class="island"
      class:locked={isl.locked}
      class:complete={isl.complete}
      class:small={isl.spot.small}
      style="{at(isl.id, isl.spot)}; --d:{(n % 4) * 0.7}s"
      draggable="false"
      data-id={isl.id}
      href={isl.locked ? undefined : isl.complete ? `/enfant/${childId}/${endlessId(isl.lvl, isl.id)}` : `/enfant/${childId}?matiere=${isl.id}`}
      aria-label={t(`subject.${isl.id}`)}
      aria-disabled={isl.locked}
    >
      {#if have[`island-${artOf(isl.id)}`]}
        <img class="art" src="/world/island-{artOf(isl.id)}.webp" alt="" />
      {:else}
        <span class="icon" aria-hidden="true"><E t={ICON[isl.id] ?? '⭐'} /></span>
        <span class="land" aria-hidden="true">
          <span class="grass"></span>
          <span class="trees">{TREES[n % TREES.length]}{TREES[(n + 2) % TREES.length]}</span>
          <span class="rock"></span>
        </span>
      {/if}
      <span class="label">
        <strong><E t={isl.locked ? '🔒 ' : ''} />{t(`subject.${isl.id}`)}</strong>
        {#if isl.locked}<small>{t('world.soon')}</small>{/if}
        {#if !isl.locked && isl.complete}
          <span class="lvl"><E t="🚀" /> {t('world.lvl', { n: isl.lvl })}</span>
          <progress class="bar" max="1" value={isl.progress} aria-label={t('world.lvlProgress')}></progress>
        {:else if !isl.locked}
          <span class="stars" aria-label={t('world.stars', { n: isl.stars })}><E t={'⭐'.repeat(isl.stars) + '☆'.repeat(3 - isl.stars)} /></span>
        {/if}
      </span>
      {#if isl.complete}<span class="sparkle" aria-hidden="true"><E t="✨🏆✨" /></span>{/if}
    </svelte:element>
  {/each}

  {#if season}<img class="season" src="/clay/deco-{season}.webp" alt="" width="96" height="96" draggable="false" />{/if}

  <div class="hero">
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
    <span class="mascot" style:--g={growth(petLevel) / 1.6} onclick={perform}><Mascot level={petLevel} size={84} {girl} {worn} action={acting} happy badge={false} /></span>
    <!-- Un seul bouton : la carte d'abord ; une fois la carte terminée, il continue avec les niveaux sans fin. -->
    {#if next}
      <a class="button primary go" href="/enfant/{childId}/{next.activity.id}">▶ {t('world.play')}</a>
    {:else}
      <a class="button primary go" href="/enfant/{childId}/{endlessId(endlessLevel(attempts))}">▶ {t('endless.title')}</a>
    {/if}
  </div>
</section>

<style>
  .season { position: absolute; left: 1.5%; top: 2%; width: clamp(56px, 9vw, 96px); height: auto; pointer-events: none; z-index: 2; filter: drop-shadow(0 4px 4px rgb(0 0 0 / 0.2)); }
  .world { container-type: inline-size; position: relative; width: 100%; aspect-ratio: 1 / 1; max-height: 82vh; overflow: hidden; border-radius: 1.6rem; margin-block: 0.6rem;
    background: linear-gradient(180deg, #4aa8ff 0%, #8fd3ff 55%, #d9f3ff 100%); background-size: cover; background-position: center;
    box-shadow: inset 0 -30px 60px rgba(255, 255, 255, 0.45), 0 8px 24px rgba(40, 90, 160, 0.25); }
  .world::before { content: ''; position: absolute; inset: 0; pointer-events: none; opacity: 0; }
  .world[data-theme]::before { opacity: 0.8; background: center / cover no-repeat; }
  .world[data-theme='theme-night']::before { background-image: url(/clay/map-night.webp); }
  .world[data-theme='theme-ice']::before { background-image: url(/clay/map-ice.webp); }
  .world[data-theme='theme-candy']::before { background-image: url(/clay/map-candy.webp); }
  .world[data-theme='theme-gold']::before { background-image: url(/clay/map-gold.webp); }
  .sun { position: absolute; left: 50%; top: -12%; width: 55%; aspect-ratio: 1; transform: translateX(-50%); background: radial-gradient(circle, rgba(255, 244, 180, 0.95), rgba(255, 244, 180, 0) 65%); pointer-events: none; }
  .cloud { position: absolute; width: 22%; height: 9%; border-radius: 999px; background: radial-gradient(ellipse at 50% 40%, #fff, rgba(255, 255, 255, 0.55) 70%, rgba(255, 255, 255, 0)); opacity: 0.9; filter: blur(1px); pointer-events: none; animation: drift 60s linear infinite; }
  .c1 { top: 8%; left: -25%; }
  .c2 { top: 40%; left: -25%; width: 28%; animation-duration: 85s; animation-delay: -30s; opacity: 0.75; }
  .c3 { top: 68%; left: -25%; width: 18%; animation-duration: 70s; animation-delay: -50s; opacity: 0.8; }
  @keyframes drift { to { transform: translateX(560%); } }

  .paths { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
  .paths path { fill: none; stroke: #fff3c4; stroke-width: 0.9; stroke-dasharray: 2.2 1.6; stroke-linecap: round; opacity: 0.9; vector-effect: non-scaling-stroke; stroke-width: 5px; filter: drop-shadow(0 2px 2px rgba(120, 80, 0, 0.35)); }

  .island { position: absolute; width: 25%; transform: translate(-50%, -8%); display: grid; justify-items: center; text-decoration: none; color: #20324d; animation: bob 4.5s ease-in-out infinite; animation-delay: var(--d); }
  @keyframes bob { 0%, 100% { transform: translate(-50%, -8%); } 50% { transform: translate(-50%, -14%); } }
  .island.small { width: 19%; }
  .land { position: relative; display: block; width: 100%; aspect-ratio: 5 / 3; filter: drop-shadow(0 14px 10px rgba(30, 60, 110, 0.35)); }
  .grass { position: absolute; left: 0; right: 0; top: 0; height: 52%; border-radius: 50%; background: radial-gradient(ellipse at 40% 30%, #b8f27a, #62c24f 60%, #3f9a3f); box-shadow: inset 0 -6px 0 rgba(30, 90, 30, 0.35), inset 0 4px 6px rgba(255, 255, 255, 0.5); }
  .rock { position: absolute; left: 4%; right: 4%; top: 26%; height: 74%; z-index: -1; background: linear-gradient(180deg, #a56f46, #6f4a30 70%, #4b3222); clip-path: polygon(0 0, 100% 0, 88% 45%, 70% 80%, 50% 100%, 30% 78%, 12% 44%); border-radius: 0 0 40% 40%; }
  .trees { position: absolute; left: 50%; top: -8%; transform: translateX(-50%); font-size: clamp(1rem, 3.4vw, 2rem); letter-spacing: 0.15em; text-shadow: 0 2px 2px rgba(0, 0, 0, 0.25); }
  .icon { position: absolute; top: -34%; font-size: clamp(2rem, 7vw, 4.2rem); text-shadow: 0 6px 10px rgba(0, 0, 0, 0.3); z-index: 2; animation: float 3.2s ease-in-out infinite; animation-delay: var(--d); }
  @keyframes float { 0%, 100% { transform: translateY(0) rotate(-3deg); } 50% { transform: translateY(-8%) rotate(3deg); } }
  .art { width: 100%; height: auto; filter: drop-shadow(0 12px 8px rgba(30, 60, 110, 0.35)); }
  .label { display: grid; justify-items: center; background: rgba(255, 255, 255, 0.92); border-radius: 1rem; padding: 0.15rem 0.7rem; box-shadow: 0 3px 8px rgba(30, 60, 110, 0.25); margin-top: -0.2rem; font-size: clamp(1.05rem, 2.2vw, 1.35rem); font-weight: 800; color: var(--navy, #1d3b6b); text-align: center; line-height: 1.15; }
  .label small { font-size: 0.8em; font-weight: 700; }
  .stars { letter-spacing: -0.1em; font-size: 0.95em; }
  .lvl { font-size: 0.85em; color: #c2570c; }
  .bar { width: 5.5rem; height: 0.55rem; accent-color: #ff8a2e; }
  .locked { filter: grayscale(1) brightness(0.9); opacity: 0.75; cursor: default; animation: none; }
  .complete .grass { background: radial-gradient(ellipse at 40% 30%, #fff3a8, #ffd34d 60%, #f0a81c); }
  .sparkle { position: absolute; top: -45%; font-size: clamp(0.9rem, 2.4vw, 1.4rem); animation: twinkle 1.8s ease-in-out infinite; }
  @keyframes twinkle { 50% { opacity: 0.45; transform: scale(1.15); } }
  a.island:active { transform: translate(-50%, -4%) scale(0.97); }

  .hero { position: absolute; left: 50%; top: 49%; transform: translate(-50%, -50%); display: grid; justify-items: center; gap: 0.3rem; z-index: 3; }
  /* Couyaya grandit avec son niveau mais reste proportionnée à la carte : elle ne cache jamais le nom des matières. */
  .mascot :global(.clay) { width: calc(16cqw * var(--g, 1)) !important; height: calc(16cqw * var(--g, 1)) !important; }
  .mascot :global(svg.mascot) { width: calc(14cqw * var(--g, 1)); height: auto; }
  .mascot { animation: float 3.6s ease-in-out infinite; filter: drop-shadow(0 8px 6px rgba(0, 0, 0, 0.25)); }
  .go { font-size: clamp(1rem, 2.6vw, 1.5rem); box-shadow: 0 6px 14px rgba(0, 90, 40, 0.35); }

  /* Scène 3D : le dessin laisse la place au canevas, les liens restent par-dessus. */
  canvas { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; transition: opacity 0.6s; }
  .solid canvas { opacity: 1; }
  .solid { touch-action: pan-y; cursor: grab; user-select: none; }
  .solid .land { visibility: hidden; }
  .solid .paths, .solid .cloud { display: none; }
  .solid .island { animation: none; -webkit-user-drag: none; }
  .solid .locked { filter: none; }
  .solid .locked .icon, .solid .locked .label { filter: grayscale(1); }

  /* Pendant le passage, seuls la scène 3D et le guide restent. */
  .leaving .island, .leaving .hero { opacity: 0; transition: opacity 0.3s; }

  /* Animations coupées : réglage du parent ou préférence du système. */
  .still .cloud, .still .island, .still .icon, .still .sparkle, .still .mascot { animation: none; }
  .still .island { transform: translate(-50%, -8%); }
</style>
