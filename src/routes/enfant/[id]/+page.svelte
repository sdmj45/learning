<script lang="ts">
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { computeMastery } from '../../../engine/mastery';
  import { rewards } from '../../../engine/rewards';
  import { recommend } from '../../../engine/select';
  import type { Attempt } from '../../../engine/types';
  import { activities, concepts, rules, subjects } from '$lib/content';
  import { childAttempts, db, type Child } from '$lib/db';
  import { t } from '$lib/i18n';

  let child = $state<Child>();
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
  const reward = $derived(rewards(rules, attempts));
  const domains = $derived([...new Set(shown.map((a) => a.domain))]);
</script>

<p><a href={subject && child ? `/enfant/${child.id}` : '/'}>← {t('back')}</a></p>
{#if child}
  <h1>{child.displayName}</h1>
  <p class="row">
    <span>⭐ {t('stars', { n: reward.stars })}</span>
    {#each reward.badges as badge (badge.id)}<span class="card">🏅 {t(`reward.${badge.recognizes}`)}</span>{/each}
  </p>

  {#if !subject}
    <h2>{t('subject.choose')}</h2>
    <div class="grid">
      {#each subjects as s (s)}
        <a class="card" href="/enfant/{child.id}?matiere={s}">
          <h2>{{ math: '📐', english: '🇬🇧', science: '🔬' }[s]} {t(`subject.${s}`)}</h2>
        </a>
      {/each}
    </div>
  {:else}
    <h2>{t(`subject.${subject}`)}</h2>
  {/if}

  {#each domains as domain (domain)}
    <h2>{t(`path.${domain}`)}</h2>
    <div class="grid">
      {#each shown.filter((a) => a.domain === domain).sort((a, b) => a.step - b.step) as a (a.id)}
        {@const picked = suggestion?.activity.id === a.id}
        <a class="card" class:recommended={picked} href="/enfant/{child.id}/{a.id}">
          {#if picked}<div>👉 {t(suggestion?.reason === 'review' ? 'path.review' : 'path.recommended')}</div>{/if}
          <strong>{a.step}. {t(`act.${a.id}`)}</strong>
          <div class="small">{t(`mode.${a.mode}`)} · {t(`diff.${a.difficulty}`)} · {t(`band.${a.band}`)}</div>
        </a>
      {/each}
    </div>
  {/each}

  <p class="row" hidden={!subject}>
    <button onclick={() => (showAll = !showAll)} aria-pressed={showAll}>{t('path.all')}</button>
    {#if subject === 'math'}<a class="button" href="/fiche">{t('offline.card')}</a>{/if}
  </p>
{/if}
