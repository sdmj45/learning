<script lang="ts">
  import E from '$lib/components/E.svelte';
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { computeMastery } from '../../../engine/mastery';
  import { gradeOf, standardPath } from '../../../engine/curriculum';
  import { activeConcepts, planOf, propose } from '../../../engine/plan';
  import { progress } from '../../../engine/progress';
  import { schoolOrder } from '../../../engine/school';
  import { recommend } from '../../../engine/select';
  import type { Attempt } from '../../../engine/types';
  import LevelMap from '$lib/components/LevelMap.svelte';
  import WorldMap from '$lib/components/WorldMap.svelte';
  import Mascot from '$lib/components/Mascot.svelte';
  import { wornNow } from '../../../engine/shop';
  import NameTag from '$lib/components/NameTag.svelte';
  import { isOn } from '../../../engine/subjectPlan';
  import { concepts, subjects } from '$lib/content';
  import { childJourney, forAge } from '$lib/levels';
  import { logout } from '$lib/session';
  import { petName, petTitle } from '$lib/pet';
  import { STARS_PER_STICKER, STICKERS, level, levelPoints, stickerCount } from '$lib/fun';
  import { childRewards } from '$lib/stars';
  import { childAttempts, db, type BaselineRow, type Child } from '$lib/db';
  import { t } from '$lib/i18n';

  let child = $state<Child>();
  /** Le cours d'anglais se déroule entièrement en anglais. */
  const tr = (key: string, vars?: Record<string, string | number>) => t(key, vars, subject === 'english' && child?.englishImmersion !== false ? 'en' : 'fr');
  let attempts = $state<Attempt[]>([]);
  let baselines = $state<BaselineRow[]>([]);
  let wish = $state('');
  let wished = $state(false);

  onMount(async () => {
    const found = await db.children.get(page.params.id!);
    if (!found) return goto('/');
    attempts = await childAttempts(found.id);
    baselines = await db.baselines.where({ childId: found.id }).toArray();
    child = found;
  });

  const subject = $derived(subjects.find((s) => s === page.url.searchParams.get('matiere')));
  const path = $derived(forAge(child?.birthYear ?? 0));
  const plan = $derived(planOf(child ?? {}));
  /** Parcours standard du niveau (ordre du programme) ; le mode personnalisé ne garde que les notions confirmées. */
  const standard = $derived(child ? standardPath(concepts.concepts, concepts.edges, gradeOf(child)).map((c) => c.id) : []);
  const active = $derived(activeConcepts(plan, standard));
  const custom = $derived(plan.mode === 'custom' && plan.concepts.length > 0);
  const shown = $derived(path.filter((a) => a.subject === subject && (!custom || active.includes(a.conceptId))));
  const order = $derived(schoolOrder(active, plan.school, concepts.edges));
  const known = $derived(new Map(baselines.map((b) => [b.conceptId, { known: b.known, at: b.at }])));
  const open = $derived(new Set(childJourney(child?.birthYear ?? 0, attempts).levels.filter((l) => l.open).map((l) => l.activity.id)));
  const suggestion = $derived(
    recommend(shown, concepts.edges, (id) => computeMastery(id, attempts, Date.now(), known.get(id)), Date.now(), order)
  );
  const reward = $derived(childRewards(attempts));
  const pet = $derived(petName(child));
  const girl = $derived(child?.gender === 'girl');
  const petLevel = $derived(level(reward.best));
  const floor = $derived(levelPoints(petLevel));
  const nextGoal = $derived(levelPoints(petLevel + 1));
  const title = $derived(tr(petTitle(child, petLevel), { pet }));
  const stickers = $derived(stickerCount(reward.stars));
  const domains = $derived([...new Set(shown.map((a) => a.domain))]);
</script>

<!-- Tout l'en-tête tient sur une ligne : la carte doit rester visible. -->
<div class="row top">
  {#if subject && child}
    <p><a href="/enfant/{child.id}">← {tr('back')}</a></p>
  {:else}
    <button class="switch" onclick={() => (logout(), goto('/'))}><E t="🚪" /> {tr('login.switch')}</button>
  {/if}
  {#if child}
    <h1><a class="name-link" href="/enfant/{child.id}/profil"><NameTag name={child.displayName} {girl} size={1.1} /></a></h1>
    <span class="chip"><E t="⭐" /> {reward.stars}</span>
    {#if reward.badges.length}
      <a class="chip" href="/enfant/{child.id}/profil" aria-label={reward.badges.map((b) => tr(`reward.${b.recognizes}`)).join(', ')}><E t="🏅" /> {reward.badges.length}</a>
    {/if}
    <a class="button small-button" href="/enfant/{child.id}/profil"><E t="👤" /> {tr('profile.title')}</a>
    <a class="button small-button" href="/enfant/{child.id}/boutique">🛍️ {tr('shop.link')}</a>
  {/if}
</div>
{#if child}
  {#if !subject}
    <WorldMap activities={path} prefs={child.subjects} {attempts} childId={child.id} {petLevel} {girl} worn={wornNow(child.owned, child.worn)} still={child.reduceMotion} />
    <details class="card">
      <summary><strong><E t="🗺️" /> {tr('world.levels')}</strong></summary>
      <LevelMap activities={path.filter((a) => isOn(child?.subjects, a.subject))} prefs={child.subjects} {attempts} childId={child.id} {petLevel} {girl} />
    </details>
    <div class="row card" style="margin-top:1rem">
      <a class="pet-link" href="/enfant/{child.id}/pip">
        <Mascot level={petLevel} size={150} {girl} worn={wornNow(child.owned, child.worn)} />
        <span class="button"><E t="🏠" /> {tr('pet.visit', { pet })}</span>
      </a>
      <div>
        <p class="score"><E t="🏆" /> {tr('points', { n: reward.points })}</p>
        <h2 style="margin:0">{tr('pet.level', { n: petLevel, pet })} · {title}</h2>
        <p aria-hidden="true"><E t={'💪'.repeat(Math.min(petLevel, 10))} /></p>
        <p>{reward.best === 0 ? tr('pet.hello', { pet }) : tr('pet.grow', { n: nextGoal - reward.points, pet })}</p>
        <progress max={nextGoal - floor} value={Math.max(0, reward.points - floor)} style="width:14rem; height:1.2rem"></progress>
      </div>
      <!-- La prochaine évolution, en ombre, pour donner envie. -->
      <div class="next-pet" aria-hidden="true">
        <Mascot level={petLevel + 1} size={70} {girl} />
        <p class="small">{levelPoints(petLevel + 1)} <E t="🏆" /></p>
      </div>
    </div>
    <h2>{tr('subject.choose')}</h2>
    <div class="grid bounce">
      {#each subjects.filter((s) => isOn(child?.subjects, s)) as s (s)}
        <a class="card tile {s}" href="/enfant/{child.id}?matiere={s}">
          <span class="big"><E t={{ math: '📐', english: '👑', science: '🔬', history: '🏰', french: '📖', geography: '🌍', emc: '⚖️' }[s] ?? '⭐'} /></span>
          <h2>{tr(`subject.${s}`)}</h2>
        </a>
      {/each}
    </div>
    <p><a class="button" href="/fiche">{tr('missions.button')}</a></p>
    <p><a class="button" href="/enfant/{child.id}/repeter"><E t="🎤" /> {t('repeat.button', {}, 'en')}</a></p>
    <p><a class="button" href="/enfant/{child.id}/erreurs"><E t="📒" /> {tr('mistakes.title')}</a></p>
    {#if baselines.length === 0}
      <p class="card"><a class="button" href="/enfant/{child.id}/diagnostic"><E t="🧭" /> {tr('diag.start')}</a></p>
    {/if}
    <details class="card">
      <summary>{tr('wish.title')}</summary>
      <p class="row">
        <select bind:value={wish}>
          <option value="">—</option>
          {#each concepts.concepts.filter((c) => c.id.match(/^(geo|eveil|calc)\./)) as c (c.id)}<option value={c.id}>{tr(`concept.${c.id}`)}</option>{/each}
        </select>
        <button disabled={!wish} onclick={async () => { await db.children.update(child!.id, { plan: propose(plan, wish, Date.now()) }); wished = true; wish = ''; }}>{tr('wish.send')}</button>
      </p>
      {#if wished}<p class="small">{tr('wish.sent')}</p>{/if}
    </details>

    <h2>{tr('album.title', { n: stickers, total: STICKERS.length })}</h2>
    <p class="small">{tr('album.next', { n: STARS_PER_STICKER })}</p>
    <div class="row card">
      {#each STICKERS as sticker, i (sticker)}
        <span style="font-size:2rem; width:2.6rem; text-align:center"><E t={i < stickers ? sticker : '❔'} /></span>
      {/each}
    </div>
  {:else}
    <h2>{tr(`subject.${subject}`)}</h2>
  {/if}

  {#each domains as domain (domain)}
    <h2>{tr(`path.${domain}`)}</h2>
    <div class="grid bounce">
      {#each shown.filter((a) => a.domain === domain).sort((a, b) => a.step - b.step) as a (a.id)}
        {@const picked = suggestion?.activity.id === a.id && open.has(a.id)}
        {@const done = progress(a.id, a.count, attempts)}
        <svelte:element
          this={open.has(a.id) ? 'a' : 'div'}
          class="card {subject}"
          class:locked={!open.has(a.id)}
          class:recommended={picked}
          class:finished={done.rounds > 0}
          href={open.has(a.id) ? `/enfant/${child.id}/${a.id}` : undefined}
        >
          {#if !open.has(a.id)}<div><E t="🔒" /> {tr('path.locked')}</div>{/if}
          {#if picked}<div><E t="👉" /> {tr({ review: 'path.review', backfill: 'path.backfill', next: 'path.recommended' }[suggestion?.reason ?? 'next'])}</div>{/if}
          {#if done.rounds > 0}
            <div><span class="badge"><E t="✅" /> {tr('play.finished')}{done.rounds > 1 ? ` × ${done.rounds}` : ''}</span></div>
          {:else if done.seen > 0}
            <div class="small"><E t="⏳" /> {tr('play.ongoing', { n: done.current, total: a.count })}</div>
          {:else}
            <div class="small">{tr('play.new')}</div>
          {/if}
          <strong>{a.step}. {tr(`act.${a.id}`)}</strong>
          <div class="small">{tr(`mode.${a.mode}`)} · {tr(`diff.${a.difficulty}`)} · {tr(`band.${a.band}`)}</div>
        </svelte:element>
      {/each}
    </div>
  {/each}

  <p class="row" hidden={!subject}>
    <a class="button" href="/fiche">{tr('missions.button')}</a>
  </p>
{/if}

<style>
  /* Changer de joueur : couleur vive, pour que l'enfant le trouve tout de suite. */
  .switch { font-size: 1.3rem; min-height: 3.4rem; color: #fff; text-shadow: 0 2px 0 rgb(0 0 0 / 0.25); background: linear-gradient(180deg, #ff9f43, #ff4f7b); border: 4px solid #fff; box-shadow: 0 6px 0 #c92a5b, 0 9px 14px rgb(43 42 76 / 0.25); }
</style>
