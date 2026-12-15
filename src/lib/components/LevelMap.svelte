<script lang="ts">
  import E from './E.svelte';
  import { subjectJourney } from '../../engine/journey';
  import { nextMixedIndex, type SubjectPrefs } from '../../engine/subjectPlan';
  import type { Attempt } from '../../engine/types';
  import type { Activity } from '$lib/content';
  import { t } from '$lib/i18n';
  import { setTrack } from '$lib/music';
  import { endlessActivity, endlessLevel, isEndless, endlessLevelOf } from '$lib/endless';
  import Mascot from './Mascot.svelte';

  let { activities, attempts, childId, petLevel, girl, prefs }: { activities: Activity[]; attempts: Attempt[]; childId: string; petLevel: number; girl: boolean; prefs?: SubjectPrefs } = $props();

  const WORLDS = [
    { icon: '🌳', color: '#d6f5c4' },
    { icon: '🏖️', color: '#ffeeb8' },
    { icon: '🏔️', color: '#dcebff' },
    { icon: '🏰', color: '#f6dcff' },
    { icon: '🚀', color: '#d9d6ff' }
  ];
  const PER_WORLD = 5;
  const map = $derived(subjectJourney(activities, attempts, (a) => !!(a as { optional?: boolean }).optional));
  const base = $derived(map.levels.length);
  /** Niveaux sans fin : la carte continue toujours après le dernier niveau. */
  const nextEndless = $derived(endlessLevel(attempts));
  const finished = $derived(map.current >= base);
  const here = $derived(finished ? base + nextEndless - 1 : map.current);
  /** Dernier numéro affiché : toujours au moins deux mondes d'avance sur le niveau à jouer. */
  const lastN = $derived(finished ? base + nextEndless - 1 + 10 : base + 4);
  const firstEndlessWorld = $derived(finished ? Math.max(Math.floor((base - 1) / PER_WORLD), Math.floor((base + nextEndless - 1) / PER_WORLD) - 1) : Math.floor((base - 1) / PER_WORLD));
  type Level = { activity: Activity; done: boolean; open: boolean };
  const levelAt = (n: number): Level | undefined => {
    if (n < base) return map.levels[n];
    const k = n - base + 1;
    return { activity: endlessActivity(k), done: k < nextEndless, open: finished && k <= nextEndless };
  };
  const worldIds = $derived(
    Array.from({ length: Math.floor(lastN / PER_WORLD) + 1 }, (_, w) => w).filter((w) => w <= Math.floor((base - 1) / PER_WORLD) || w >= firstEndlessWorld)
  );
  const worlds = $derived(worldIds.map((w) => ({ w, levels: Array.from({ length: PER_WORLD }, (_, i) => w * PER_WORLD + i).filter((n) => n <= lastN).map((n) => ({ n, level: levelAt(n)! })) })));
  const nameOf = (a: Activity) => (isEndless(a.id) ? t('endless.level', { n: endlessLevelOf(a.id) }) : t(`act.${a.id}`));
  const zone = (w: number) => (w >= WORLDS.length ? ` · ${t('map.zone', { n: Math.floor(w / WORLDS.length) + 1 })}` : '');
  /** Prochain niveau : le mélange du jour entre les matières activées, selon les priorités des parents. */
  const nextIndex = $derived(nextMixedIndex(map.levels, map.firstUndone, attempts, prefs));
  const next = $derived(map.levels[nextIndex]);
  // La carte joue l'air du niveau à atteindre.
  $effect(() => setTrack(map.current));
  const ENDLESS = 'inf-';
  const icon = { math: '📐', english: '👑', science: '🔬', history: '🏰', french: '📖', geography: '🌍', emc: '⚖️', chinese: '🀄' } as Record<string, string>;
</script>

<div class="row head">
  <h2><E t="🗺️" /> {t('map.title')}</h2>
  {#if next}
    <a class="button primary" href="/enfant/{childId}/{next.activity.id}">▶ {t('map.play', { n: nextIndex + 1 })} · {t(`act.${next.activity.id}`)}</a>
  {:else}
    <a class="button primary" href="/enfant/{childId}/{ENDLESS}{nextEndless}">🚀 {t('endless.go', { n: nextEndless })}</a>
  {/if}
</div>

<!-- Un plateau de jeu : un monde par ligne, le chemin serpente de l'une à l'autre. -->
<div class="map card">
  {#each worlds as { w, levels } (w)}
    {@const world = WORLDS[w % WORLDS.length]}
    <section style="background:{world.color}">
      <h3><E t={world.icon} /> {t(`map.world.${w % WORLDS.length}`)}{zone(w)}</h3>
      <ol class:back={w % 2 === 1}>
        {#each levels as { n, level } (n)}
          <li>
            <svelte:element
              this={level.open ? 'a' : 'div'}
              class="stop"
              class:done={level.done}
              class:here={n === here}
              class:locked={!level.open}
              href={level.open ? `/enfant/${childId}/${level.activity.id}` : undefined}
              aria-label="{t('map.level', { n: n + 1 })} : {nameOf(level.activity)}"
            >
              {#if n === here}<span class="pip"><Mascot level={petLevel} size={44} {girl} /></span>{/if}
              <span class="dot"><E t={level.open ? (isEndless(level.activity.id) ? '🚀' : icon[level.activity.subject]) : '🔒'} /></span>
              <span class="number"><b>{n + 1}</b><E t={level.done ? ' ⭐' : ''} /></span>
              {#if level.open}<span class="name" title={nameOf(level.activity)}>{nameOf(level.activity)}</span>{/if}
            </svelte:element>
          </li>
        {/each}
      </ol>
    </section>
  {/each}
</div>

<style>
  .head { justify-content: space-between; margin: 0.5rem 0; }
  .head h2 { margin: 0; }
  .map { padding: 0.4rem; }
  section { border-radius: 1.2rem; padding: 0.1rem 0.4rem 0.3rem; }
  section + section { margin-top: 0.3rem; }
  h3 { margin: 0; font-size: 0.9rem; text-align: center; }
  ol { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); }
  ol.back { direction: rtl; }
  li { position: relative; display: flex; justify-content: center; direction: ltr; text-align: center; min-width: 0; }
  /* Le chemin en pointillés entre deux niveaux d'une même ligne. */
  li:not(:last-child)::after { content: ''; position: absolute; top: 1.7rem; left: calc(50% + 2rem); width: calc(100% - 4rem); border-top: 6px dotted #b98d52; }
  .back li:not(:last-child)::after { left: auto; right: calc(50% + 2rem); }
  .stop { position: relative; display: flex; flex-direction: column; align-items: center; width: 100%; min-width: 0; text-decoration: none; color: inherit; line-height: 1.2; }
  .dot { width: 3.4rem; height: 3.4rem; border-radius: 50%; display: grid; place-items: center; font-size: 1.7rem; background: #fff; border: 4px solid #ffb22e; box-shadow: 0 4px 0 rgb(43 42 76 / 0.18); }
  .done .dot { border-color: var(--green); background: #e5f8ee; }
  .locked { opacity: 0.55; }
  .locked .dot { border-color: #aab4c8; }
  .here .dot { animation: pulse 1.2s ease-in-out infinite; border-color: #ff5a8a; }
  .pip { position: absolute; right: calc(50% + 1.3rem); top: -0.5rem; z-index: 1; }
  .number { font-size: 0.85rem; }
  /* Le nom reste dans sa case : deux lignes au plus, jamais par-dessus le voisin. */
  .name { font-size: 0.7rem; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; overflow: hidden; overflow-wrap: anywhere; max-width: 100%; padding: 0 0.15rem; }
  @media (max-width: 36rem) { .name { display: none; } }
  @keyframes pulse { 50% { transform: scale(1.14); box-shadow: 0 0 0 10px rgb(255 90 138 / 0.25); } }
</style>
