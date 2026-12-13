<script lang="ts">
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { computeMastery } from '../../../engine/mastery';
  import { progress } from '../../../engine/progress';
  import { recommend } from '../../../engine/select';
  import type { Attempt } from '../../../engine/types';
  import LevelMap from '$lib/components/LevelMap.svelte';
  import Mascot from '$lib/components/Mascot.svelte';
  import { activities, concepts, subjects } from '$lib/content';
  import { STARS_PER_STICKER, STICKERS, level, levelPoints, stickerCount } from '$lib/fun';
  import { childRewards } from '$lib/stars';
  import { childAttempts, db, type Child } from '$lib/db';
  import { t } from '$lib/i18n';

  let child = $state<Child>();
  /** Le cours d'anglais se déroule entièrement en anglais. */
  const tr = (key: string, vars?: Record<string, string | number>) => t(key, vars, subject === 'english' && child?.englishImmersion !== false ? 'en' : 'fr');
  let attempts = $state<Attempt[]>([]);
  let showAll = $state(false);

  onMount(async () => {
    const found = await db.children.get(page.params.id!);
    if (!found) return goto('/');
    attempts = await childAttempts(found.id);
    child = found;
  });

  const age = $derived(child ? new Date().getFullYear() - child.birthYear : 0);
  const subject = $derived(subjects.find((s) => s === page.url.searchParams.get('matiere')));
  const inSubject = $derived(activities.filter((a) => a.subject === subject));
  // L'âge ne fait que filtrer l'affichage : toutes les activités restent accessibles.
  const suited = $derived(inSubject.filter((a) => age >= a.ageRange[0] && age <= a.ageRange[1]));
  const shown = $derived(showAll || suited.length === 0 ? inSubject : suited);
  const suggestion = $derived(
    recommend(suited.length ? suited : inSubject, concepts.edges, (id) => computeMastery(id, attempts), Date.now())
  );
  /** Le parcours en niveaux couvre toutes les matières adaptées à l'âge. */
  const forAge = $derived(activities.filter((a) => age >= a.ageRange[0] && age <= a.ageRange[1]));
  const reward = $derived(childRewards(attempts));
  const petLevel = $derived(level(reward.best));
  const floor = $derived(levelPoints(petLevel));
  const nextGoal = $derived(levelPoints(petLevel + 1));
  const title = $derived(tr(`pet.title.${Math.min(petLevel, 10)}`));
  const stickers = $derived(stickerCount(reward.stars));
  const domains = $derived([...new Set(shown.map((a) => a.domain))]);
</script>

<p><a href={subject && child ? `/enfant/${child.id}` : '/'}>← {tr('back')}</a></p>
{#if child}
  <h1>{child.displayName}</h1>
  <p class="row">
    <span>⭐ {tr('stars', { n: reward.stars })}</span>
    {#each reward.badges as badge (badge.id)}<span class="card">🏅 {tr(`reward.${badge.recognizes}`)}</span>{/each}
  </p>

  {#if !subject}
    <LevelMap activities={forAge.length ? forAge : activities} {attempts} childId={child.id} {petLevel} />
    <div class="row card" style="margin-top:1rem">
      <a class="pet-link" href="/enfant/{child.id}/pip">
        <Mascot level={petLevel} size={150} />
        <span class="button">🏠 {tr('pet.visit')}</span>
      </a>
      <div>
        <p class="score">🏆 {tr('points', { n: reward.points })}</p>
        <h2 style="margin:0">{tr('pet.level', { n: petLevel })} · {title}</h2>
        <p aria-hidden="true">{'💪'.repeat(Math.min(petLevel, 10))}</p>
        <p>{reward.best === 0 ? tr('pet.hello') : tr('pet.grow', { n: nextGoal - reward.points })}</p>
        <progress max={nextGoal - floor} value={Math.max(0, reward.points - floor)} style="width:14rem; height:1.2rem"></progress>
      </div>
      <!-- La prochaine évolution, en ombre, pour donner envie. -->
      <div class="next-pet" aria-hidden="true">
        <Mascot level={petLevel + 1} size={70} />
        <p class="small">{levelPoints(petLevel + 1)} 🏆</p>
      </div>
    </div>
    <h2>{tr('subject.choose')}</h2>
    <div class="grid bounce">
      {#each subjects as s (s)}
        <a class="card tile {s}" href="/enfant/{child.id}?matiere={s}">
          <span class="big">{{ math: '📐', english: '🇬🇧', science: '🔬' }[s]}</span>
          <h2>{tr(`subject.${s}`)}</h2>
        </a>
      {/each}
    </div>
    <p><a class="button" href="/fiche">{tr('missions.button')}</a></p>

    <h2>{tr('album.title', { n: stickers, total: STICKERS.length })}</h2>
    <p class="small">{tr('album.next', { n: STARS_PER_STICKER })}</p>
    <div class="row card">
      {#each STICKERS as sticker, i (sticker)}
        <span style="font-size:2rem; width:2.6rem; text-align:center">{i < stickers ? sticker : '❔'}</span>
      {/each}
    </div>
  {:else}
    <h2>{tr(`subject.${subject}`)}</h2>
  {/if}

  {#each domains as domain (domain)}
    <h2>{tr(`path.${domain}`)}</h2>
    <div class="grid bounce">
      {#each shown.filter((a) => a.domain === domain).sort((a, b) => a.step - b.step) as a (a.id)}
        {@const picked = suggestion?.activity.id === a.id}
        {@const done = progress(a.id, a.count, attempts)}
        <a class="card {subject}" class:recommended={picked} class:finished={done.rounds > 0} href="/enfant/{child.id}/{a.id}">
          {#if picked}<div>👉 {tr(suggestion?.reason === 'review' ? 'path.review' : 'path.recommended')}</div>{/if}
          {#if done.rounds > 0}
            <div><span class="badge">✅ {tr('play.finished')}{done.rounds > 1 ? ` × ${done.rounds}` : ''}</span></div>
          {:else if done.seen > 0}
            <div class="small">⏳ {tr('play.ongoing', { n: done.current, total: a.count })}</div>
          {:else}
            <div class="small">{tr('play.new')}</div>
          {/if}
          <strong>{a.step}. {tr(`act.${a.id}`)}</strong>
          <div class="small">{tr(`mode.${a.mode}`)} · {tr(`diff.${a.difficulty}`)} · {tr(`band.${a.band}`)}</div>
        </a>
      {/each}
    </div>
  {/each}

  <p class="row" hidden={!subject}>
    <button onclick={() => (showAll = !showAll)} aria-pressed={showAll}>{tr('path.all')}</button>
    <a class="button" href="/fiche">{tr('missions.button')}</a>
  </p>
{/if}
