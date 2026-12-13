<script lang="ts">
  import { onMount } from 'svelte';
  import { journey } from '../../engine/journey';
  import type { Attempt } from '../../engine/types';
  import type { Activity } from '$lib/content';
  import { t } from '$lib/i18n';
  import Mascot from './Mascot.svelte';

  let { activities, attempts, childId, petLevel, girl }: { activities: Activity[]; attempts: Attempt[]; childId: string; petLevel: number; girl: boolean } = $props();

  const WORLDS = [
    { icon: '🌳', color: '#d6f5c4' },
    { icon: '🏖️', color: '#ffeeb8' },
    { icon: '🏔️', color: '#dcebff' },
    { icon: '🏰', color: '#f6dcff' },
    { icon: '🚀', color: '#d9d6ff' }
  ];
  const PER_WORLD = 5;
  const map = $derived(journey(activities, attempts));
  const worlds = $derived(
    Array.from({ length: Math.ceil(map.levels.length / PER_WORLD) }, (_, w) => map.levels.slice(w * PER_WORLD, (w + 1) * PER_WORLD))
  );
  const next = $derived(map.levels[map.current]);
  const icon = { math: '📐', english: '🇬🇧', science: '🔬' } as Record<string, string>;
  let box: HTMLDivElement;

  // La carte s'ouvre sur la position de l'enfant, sans faire défiler la page.
  onMount(() => {
    const here = box.querySelector<HTMLElement>('.here');
    if (here) box.scrollTop = here.offsetTop - box.clientHeight / 2;
  });
</script>

<h2>🗺️ {t('map.title')}</h2>
<p>
  {#if next}
    <a class="button primary" href="/enfant/{childId}/{next.activity.id}">▶ {t('map.play', { n: map.current + 1 })} · {t(`act.${next.activity.id}`)}</a>
  {:else}
    <strong>🏆 {t('map.all')}</strong>
  {/if}
</p>

<div class="map card" bind:this={box}>
  {#each worlds as levels, w (w)}
    {@const world = WORLDS[w % WORLDS.length]}
    <section style="background:{world.color}">
      <h3>{world.icon} {t(`map.world.${w % WORLDS.length}`)}</h3>
      <ol>
        {#each levels as level, i (level.activity.id)}
          {@const n = w * PER_WORLD + i}
          <li style="--shift:{Math.sin(n * 1.3) * 32}%">
            <svelte:element
              this={level.open ? 'a' : 'div'}
              class="stop"
              class:done={level.done}
              class:here={n === map.current}
              class:locked={!level.open}
              href={level.open ? `/enfant/${childId}/${level.activity.id}` : undefined}
              aria-label="{t('map.level', { n: n + 1 })} : {t(`act.${level.activity.id}`)}"
            >
              {#if n === map.current}<span class="pip"><Mascot level={petLevel} size={64} {girl} /></span>{/if}
              <span class="dot">{level.open ? icon[level.activity.subject] : '🔒'}</span>
              <b>{n + 1}</b>
              {#if level.done}<span class="stars">⭐⭐⭐</span>{/if}
            </svelte:element>
            {#if level.open}<span class="name">{t(`act.${level.activity.id}`)}</span>{/if}
          </li>
        {/each}
      </ol>
    </section>
  {/each}
</div>

<style>
  .map { max-height: 65vh; overflow-y: auto; position: relative; padding: 0.5rem; }
  section { border-radius: 1.2rem; padding: 0.5rem 0 1rem; margin-bottom: 0.5rem; }
  h3 { text-align: center; margin: 0.25rem 0; }
  ol { list-style: none; margin: 0; padding: 0; }
  li { display: flex; flex-direction: column; align-items: center; transform: translateX(var(--shift)); padding-bottom: 0.4rem; }
  /* Le chemin en pointillés entre deux niveaux. */
  li:not(:last-child)::after { content: ''; height: 1.4rem; border-left: 6px dotted #b98d52; }
  .stop { position: relative; display: flex; flex-direction: column; align-items: center; text-decoration: none; color: inherit; }
  .dot { width: 4.6rem; height: 4.6rem; border-radius: 50%; display: grid; place-items: center; font-size: 2.2rem; background: #fff; border: 5px solid #ffb22e; box-shadow: 0 6px 0 rgb(43 42 76 / 0.18); }
  .done .dot { border-color: var(--green); background: #e5f8ee; }
  .locked { opacity: 0.55; }
  .locked .dot { border-color: #aab4c8; }
  .here .dot { animation: pulse 1.2s ease-in-out infinite; border-color: #ff5a8a; }
  .pip { position: absolute; right: 100%; top: -0.8rem; }
  .stars { font-size: 0.8rem; }
  .name { font-size: 0.9rem; }
  @keyframes pulse { 50% { transform: scale(1.14); box-shadow: 0 0 0 12px rgb(255 90 138 / 0.25); } }
</style>
