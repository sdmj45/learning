<script lang="ts">
  import { subjectJourney } from '../../engine/journey';
  import { pickMixed, type SubjectPrefs } from '../../engine/subjectPlan';
  import type { Attempt } from '../../engine/types';
  import type { Activity } from '$lib/content';
  import { t } from '$lib/i18n';
  import { setTrack } from '$lib/music';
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
  const map = $derived(subjectJourney(activities, attempts));
  const worlds = $derived(
    Array.from({ length: Math.ceil(map.levels.length / PER_WORLD) }, (_, w) => map.levels.slice(w * PER_WORLD, (w + 1) * PER_WORLD))
  );
  /** Prochain niveau : le mélange du jour entre les matières activées, selon les priorités des parents. */
  const nextIndex = $derived.by(() => {
    const subjectOf = new Map(map.levels.map((l) => [l.activity.id, l.activity.subject]));
    const recent = [...attempts].sort((a, b) => a.at - b.at).slice(-30).flatMap((a) => subjectOf.get(a.activityId) ?? []);
    const open = new Map([...map.firstUndone].map(([subject, index]) => [subject, { activity: map.levels[index].activity, index }]));
    return pickMixed(open, recent, prefs, [...open.keys()])?.index ?? -1;
  });
  const next = $derived(map.levels[nextIndex]);
  // La carte joue l'air du niveau à atteindre.
  $effect(() => setTrack(map.current));
  const icon = { math: '📐', english: '🇬🇧', science: '🔬', history: '🏰', french: '📖', geography: '🌍', emc: '⚖️' } as Record<string, string>;
</script>

<div class="row head">
  <h2>🗺️ {t('map.title')}</h2>
  {#if next}
    <a class="button primary" href="/enfant/{childId}/{next.activity.id}">▶ {t('map.play', { n: nextIndex + 1 })} · {t(`act.${next.activity.id}`)}</a>
  {:else}
    <strong class="chip">🏆 {t('map.all')}</strong>
  {/if}
</div>

<!-- Un plateau de jeu : un monde par ligne, le chemin serpente de l'une à l'autre. -->
<div class="map card">
  {#each worlds as levels, w (w)}
    {@const world = WORLDS[w % WORLDS.length]}
    <section style="background:{world.color}">
      <h3>{world.icon} {t(`map.world.${w % WORLDS.length}`)}</h3>
      <ol class:back={w % 2 === 1}>
        {#each levels as level, i (level.activity.id)}
          {@const n = w * PER_WORLD + i}
          <li>
            <svelte:element
              this={level.open ? 'a' : 'div'}
              class="stop"
              class:done={level.done}
              class:here={n === map.current}
              class:locked={!level.open}
              href={level.open ? `/enfant/${childId}/${level.activity.id}` : undefined}
              aria-label="{t('map.level', { n: n + 1 })} : {t(`act.${level.activity.id}`)}"
            >
              {#if n === map.current}<span class="pip"><Mascot level={petLevel} size={44} {girl} /></span>{/if}
              <span class="dot">{level.open ? icon[level.activity.subject] : '🔒'}</span>
              <span class="number"><b>{n + 1}</b>{level.done ? ' ⭐' : ''}</span>
              {#if level.open}<span class="name">{t(`act.${level.activity.id}`)}</span>{/if}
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
  li { position: relative; display: flex; justify-content: center; direction: ltr; text-align: center; }
  /* Le chemin en pointillés entre deux niveaux d'une même ligne. */
  li:not(:last-child)::after { content: ''; position: absolute; top: 1.7rem; left: calc(50% + 2rem); width: calc(100% - 4rem); border-top: 6px dotted #b98d52; }
  .back li:not(:last-child)::after { left: auto; right: calc(50% + 2rem); }
  .stop { position: relative; display: flex; flex-direction: column; align-items: center; max-width: 100%; text-decoration: none; color: inherit; line-height: 1.2; }
  .dot { width: 3.4rem; height: 3.4rem; border-radius: 50%; display: grid; place-items: center; font-size: 1.7rem; background: #fff; border: 4px solid #ffb22e; box-shadow: 0 4px 0 rgb(43 42 76 / 0.18); }
  .done .dot { border-color: var(--green); background: #e5f8ee; }
  .locked { opacity: 0.55; }
  .locked .dot { border-color: #aab4c8; }
  .here .dot { animation: pulse 1.2s ease-in-out infinite; border-color: #ff5a8a; }
  .pip { position: absolute; right: calc(50% + 1.3rem); top: -0.5rem; z-index: 1; }
  .number { font-size: 0.85rem; }
  .name { font-size: 0.75rem; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; max-width: 9rem; }
  @media (max-width: 36rem) { .name { display: none; } }
  @keyframes pulse { 50% { transform: scale(1.14); box-shadow: 0 0 0 10px rgb(255 90 138 / 0.25); } }
</style>
