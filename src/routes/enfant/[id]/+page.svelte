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
  import { BUILD_STEPS, activeCastle, activeStep, balance, buildStep, castleImg, nextCastle, wornNow } from '../../../engine/shop';
  import { nextSouvenirIn, souvenirCount } from '../../../engine/souvenirs';
  import NameTag from '$lib/components/NameTag.svelte';
  import { isOn } from '../../../engine/subjectPlan';
  import { concepts, coreConcepts, subjects } from '$lib/content';
  import { childJourney, forAge } from '$lib/levels';
  import { endlessLevel } from '$lib/endless';
  import { ageMode } from '../../../engine/ageMode';
  import { logout } from '$lib/session';
  import { BRAND, petName, petTitle } from '$lib/pet';
  import { STARS_PER_STICKER, STICKERS, level, levelPoints, stickerCount } from '$lib/fun';
  import { childRewards } from '$lib/stars';
  import { childAttempts, db, type BaselineRow, type Child } from '$lib/db';
  import { t } from '$lib/i18n';
  import { speak } from '$lib/speech';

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
  const path = $derived(forAge(child?.birthYear ?? 0, child?.schoolLevel, child?.subjects));
  const plan = $derived(planOf(child ?? {}));
  /** Parcours standard du niveau (ordre du programme) ; le mode personnalisé ne garde que les notions confirmées. */
  const standard = $derived(child ? standardPath(coreConcepts, concepts.edges, gradeOf(child)).map((c) => c.id) : []);
  const active = $derived(activeConcepts(plan, standard));
  const custom = $derived(plan.mode === 'custom' && plan.concepts.length > 0);
  const shown = $derived(path.filter((a) => a.subject === subject && (!custom || active.includes(a.conceptId))));
  const order = $derived(schoolOrder(active, plan.school, concepts.edges));
  const known = $derived(new Map(baselines.map((b) => [b.conceptId, { known: b.known, at: b.at }])));
  const open = $derived(new Set(childJourney(child?.birthYear ?? 0, attempts, child?.schoolLevel, child?.subjects).levels.filter((l) => l.open).map((l) => l.activity.id)));
  const suggestion = $derived(
    recommend(shown, concepts.edges, (id) => computeMastery(id, attempts, Date.now(), known.get(id)), Date.now(), order)
  );
  const reward = $derived(childRewards(attempts));
  const cOwned = $derived(child?.owned ?? []);
  const cStep = $derived(activeStep(cOwned));
  const cNo = $derived(activeCastle(cOwned));
  const cNext = $derived(buildStep(nextCastle(cOwned) ?? '')?.price ?? 0);
  const cLeft = $derived(balance(reward.stars, cOwned, child?.paid ?? {}));
  const pet = $derived(petName(child));
  const girl = $derived(child?.gender === 'girl');
  const petLevel = $derived(level(reward.best));
  const floor = $derived(levelPoints(petLevel));
  const nextGoal = $derived(levelPoints(petLevel + 1));
  const title = $derived(tr(petTitle(child, petLevel), { pet }));
  const stickers = $derived(stickerCount(reward.stars));
  /** Montée de niveau : on le fête une seule fois (le dernier niveau vu est gardé dans le profil). */
  let grew = $state(false);
  $effect(() => {
    if (!child || reward.best === 0 && attempts.length === 0 && child.seenLevel === undefined) return;
    const now = petLevel;
    const seen = child.seenLevel;
    if (seen === now) return;
    if (seen !== undefined && now > seen) {
      grew = true;
      setTimeout(() => (grew = false), 3500);
      setTimeout(() => void speak(tr('pet.cheer.up', { pet: BRAND }), undefined, young), 800);
    }
    void db.children.update(child.id, { seenLevel: now }).catch(() => {});
    child.seenLevel = now;
  });
  const domains = $derived([...new Set(shown.map((a) => a.domain))]);
  const young = $derived(!!child && new Date().getFullYear() - child.birthYear < 7);
  /** La mascotte se présente une fois par visite (pas à chaque retour sur l'accueil). */
  let greeted = false;
  $effect(() => {
    if (!child || greeted || grew) return;
    greeted = true;
    const key = `couyaya.hello.${child.id}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, '1');
    setTimeout(() => void speak(tr(attempts.length ? 'pet.cheer.wait' : 'pet.cheer.hello', { pet: BRAND }), undefined, young), 1200);
  });
</script>

<!-- Tout l'en-tête tient sur une ligne : la carte doit rester visible. -->
<div class="row top">
  {#if subject && child}
    <p><a class="button" href="/enfant/{child.id}">← {tr('back')}</a></p>
  {:else}
    <button class="switch" onclick={() => (logout(), goto('/'))}><E t="🚪" /> {tr('login.switch')}</button>
  {/if}
  {#if child}
    <h1><a class="name-link" href="/enfant/{child.id}/profil"><NameTag name={child.displayName} {girl} size={1.1} /></a></h1>
    <span class="chip"><E t="⭐" /> {reward.stars}</span>
    <a class="button small-button" href="/enfant/{child.id}/profil"><E t="👤" /> {tr('profile.title')}</a>
    <a class="button small-button" href="/enfant/{child.id}/boutique">🛍️ {tr('shop.link')}</a>
  {/if}
</div>
{#if child}
  {#if !subject}
    <div class="twocol">
    <div>
    <WorldMap activities={path} prefs={child.subjects} {attempts} childId={child.id} {petLevel} {girl} worn={wornNow(child.owned, child.worn)} still={child.reduceMotion} />
    </div>
    <div class="side">
    <div class="row card pet">
      <a class="pet-link" href="/enfant/{child.id}/pip" aria-label={tr('pet.visit', { pet })}>
        <Mascot level={petLevel} size={130} {girl} levelUp={grew} worn={wornNow(child.owned, child.worn)} badge={false} />
      </a>
      <div>
        <h2 style="margin:0">{tr('pet.level', { n: petLevel, pet })} · {title}</h2>
        <progress max={nextGoal - floor} value={Math.max(0, reward.points - floor)} style="width:min(14rem, 100%); height:1.2rem" aria-label={tr('pet.hello', { pet })}></progress>
        <p>{grew ? tr('pet.grew', { pet }) : reward.best === 0 ? tr('pet.hello', { pet }) : tr('pet.grow', { pet })}</p>
        <div class="myworld">
          <strong>{tr('world.mine')}</strong>
          <div class="wcards">
            <a class="wcard" href="/enfant/{child.id}/pip">
              <span class="wimg mimi"><img src="/castle/card-mimi-house.webp" alt="" draggable="false" /><span class="mimi-on"><Mascot level={petLevel} size={64} {girl} worn={wornNow(child.owned, child.worn)} badge={false} /></span></span>
              <strong>{tr('pet.visit', { pet })}</strong>
              <span class="small">{tr('pet.souvenir.next', { n: nextSouvenirIn(reward.stars), got: souvenirCount(reward.stars) })}</span>
            </a>
            <a class="wcard" href="/enfant/{child.id}/chateau">
              <span class="wimg"><img src="/castle/{castleImg(cNo, cStep)}.webp" alt="" draggable="false" /></span>
              <strong>{tr('castle.go')} n°{cNo}</strong>
              <span class="small">{tr('castle.step', { n: cStep, max: BUILD_STEPS.length })}</span>
              <progress max={cNext || 1} value={Math.min(cLeft, cNext)} aria-label={tr('castle.progress')}></progress>
              <span class="small"><E t="⭐" /> {Math.min(cLeft, cNext)} / {cNext}</span>
            </a>
          </div>
        </div>
      </div>
    </div>
    <details class="card more">
      <summary><strong><E t="🎒" /> {tr('home.more')}</strong></summary>
      <div class="grid">
        <a class="button" href="/fiche">{tr('missions.button')}</a>
        <a class="button" href="/enfant/{child.id}/repeter"><E t="🎤" /> {t('repeat.button', {}, 'en')}</a>
        <a class="button" href="/enfant/{child.id}/erreurs"><E t="📒" /> {tr('mistakes.title')}</a>
        {#if baselines.length === 0}<a class="button" href="/enfant/{child.id}/diagnostic"><E t="🧭" /> {tr('diag.start')}</a>{/if}
      </div>
      <details>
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
      <details>
        <summary>{tr('album.title', { n: stickers, total: STICKERS.length })}</summary>
        <p class="small">{tr('album.next', { n: STARS_PER_STICKER })}</p>
        <div class="row">
          {#each STICKERS as sticker, i (sticker)}
            <span style="font-size:2rem; width:2.6rem; text-align:center"><E t={i < stickers ? sticker : '❔'} /></span>
          {/each}
        </div>
      </details>
      <details>
        <summary><E t="🗺️" /> {tr('world.levels')}</summary>
        <LevelMap activities={path.filter((a) => isOn(child?.subjects, a.subject))} prefs={child.subjects} {attempts} childId={child.id} {petLevel} {girl} />
      </details>
    </details>
    </div>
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
  .myworld { display: grid; gap: 0.4rem; margin-top: 0.5rem; }
  .wcards { display: grid; grid-template-columns: repeat(auto-fit, minmax(10.5rem, 1fr)); gap: 0.7rem; }
  .wcard { display: grid; gap: 0.2rem; justify-items: center; text-align: center; padding: 0.5rem; border-radius: 1.1rem; background: #fff; border: 3px solid #fff; box-shadow: 0 5px 0 #b8d8f5, 0 8px 14px rgb(43 42 76 / 0.18); text-decoration: none; color: inherit; }
  .wimg { display: grid; place-items: center; width: 100%; aspect-ratio: 3 / 2; border-radius: 0.8rem; overflow: hidden; background: #f9e8e0; }
  .wimg img { width: 100%; height: 100%; object-fit: cover; }
  .wimg.mimi { position: relative; }
  .mimi-on { position: absolute; right: 4%; bottom: 2%; }
  .wcard progress { width: 90%; height: 0.8rem; accent-color: #ff8a2e; }
  /* Changer de joueur : couleur vive, pour que l'enfant le trouve tout de suite. */
  .switch { font-size: 1.3rem; min-height: 3.4rem; color: #fff; text-shadow: 0 2px 0 rgb(0 0 0 / 0.25); background: linear-gradient(180deg, #ff9f43, #ff4f7b); border: 4px solid #fff; box-shadow: 0 6px 0 #c92a5b, 0 9px 14px rgb(43 42 76 / 0.25); }
</style>
