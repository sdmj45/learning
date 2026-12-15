<script lang="ts">
  import E from '$lib/components/E.svelte';
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import Mascot from '$lib/components/Mascot.svelte';
  import { wornNow } from '../../../../engine/shop';
  import NameTag from '$lib/components/NameTag.svelte';
  import { activities, subjects } from '$lib/content';
  import { isOn, isOptional } from '../../../../engine/subjectPlan';
  import { ACHIEVEMENTS, earned } from '../../../../engine/achievements';
  import { childAttempts, db, type Child } from '$lib/db';
  import { STICKERS, level, stickerCount } from '$lib/fun';
  import { t } from '$lib/i18n';
  import { childJourney } from '$lib/levels';
  import { needed, successes } from '../../../../engine/journey';
  import { petName, petTitle } from '$lib/pet';
  import { childRewards } from '$lib/stars';
  import type { Attempt } from '../../../../engine/types';

  const childId = page.params.id!;
  let child = $state.raw<Child>();
  let attempts = $state.raw<Attempt[]>([]);
  let form = $state({ petName: '' });
  const subjectByActivity = new Map(activities.map((a) => [a.id, a.subject]));
  const won = $derived(earned(attempts, (id) => subjectByActivity.get(id), subjects.filter((s) => !isOptional(s)), new Date().getTimezoneOffset()));
  let message = $state('');

  onMount(async () => {
    const found = await db.children.get(childId);
    if (!found) return goto('/');
    attempts = await childAttempts(childId);
    child = found;
    form = { petName: petName(found) };
  });

  async function save(event: SubmitEvent) {
    event.preventDefault();
    // Seul le nom du compagnon se change ici ; le reste du profil est réservé aux parents.
    // Vide ou nom d'origine : la mascotte suit le choix garçon ou fille.
    const typed = form.petName.trim();
    const custom = typed === 'Couyaya' || typed === 'Pip' || typed === 'Pia' ? '' : typed;
    const values = { petName: custom };
    await db.children.update(childId, values);
    child = { ...child!, ...values };
    form.petName = petName(child);
    message = t('profile.saved');
  }

  const reward = $derived(childRewards(attempts));
  const map = $derived(childJourney(child?.birthYear ?? 0, attempts, child?.schoolLevel, child?.subjects));
  const petLevel = $derived(level(reward.best));
  const girl = $derived(child?.gender === 'girl');
  const good = $derived(attempts.filter((a) => a.correct).length);
  const stats = $derived([
    { icon: '🗺️', label: t('profile.level'), value: `${Math.min(map.current + 1, map.levels.length)} / ${map.levels.length}` },
    { icon: '🐣', label: t('profile.pet', { pet: petName(child) }), value: `${petLevel} · ${t(petTitle(child, petLevel), { pet: petName(child) })}` },
    { icon: '⭐', label: t('profile.stars'), value: reward.stars },
    { icon: '✅', label: t('profile.good'), value: good },
    { icon: '📔', label: t('profile.stickers'), value: `${stickerCount(reward.stars)} / ${STICKERS.length}` }
  ]);
</script>

<p><a class="button" href="/enfant/{childId}">← {t('back')}</a></p>

{#if child}
  <div class="tile">
    <Mascot level={petLevel} size={130} {girl} worn={wornNow(child?.owned, child?.worn)} />
    <h1><NameTag name={child.displayName} {girl} /></h1>
  </div>

  <div class="grid stats">
    {#each stats as s (s.label)}
      <div class="card tile"><span class="icon"><E t={s.icon} /></span><div class="small">{s.label}</div><strong>{s.value}</strong></div>
    {/each}
  </div>

  <h2>{t('profile.subjects')}</h2>
  <div class="card">
    {#each subjects.filter((s) => isOn(child?.subjects, s)) as subject (subject)}
      {@const levels = map.levels.filter((l) => l.activity.subject === subject)}
      {@const need = levels.reduce((n, l) => n + needed(l.activity.count), 0)}
      {@const got = levels.reduce((n, l) => n + Math.min(needed(l.activity.count), successes(l.activity.id, attempts)), 0)}
      <p><strong>{t(`subject.${subject}`)}</strong><br /><progress max={need || 1} value={got} style="width:100%" aria-label={t(`subject.${subject}`)}></progress></p>
    {/each}
  </div>

  <h2>{t('ach.title')}</h2>
  <div class="trophies">
    {#each ACHIEVEMENTS as id (id)}
      <div class="trophy" class:locked={!won[id]}>
        <img src="/clay/badge-{id}.webp" alt="" width="84" height="84" loading="lazy" draggable="false" />
        <strong>{t(`ach.${id}`)}</strong>
        <small>{t(`ach.${id}.how`)}</small>
      </div>
    {/each}
  </div>

  {#if reward.badges.length}
    <h2>{t('profile.badges')}</h2>
    <p class="row">{#each reward.badges as badge (badge.id)}<span class="chip"><E t="🏅" /> {t(`reward.${badge.recognizes}`)}</span>{/each}</p>
  {/if}

  <h2>{t('profile.petname')}</h2>
  <form class="card row" onsubmit={save}>
    <label>🐤 <input bind:value={form.petName} maxlength="12" aria-label={t('profile.petname')} /></label>
    <button class="primary">{t('profile.save')}</button>
    {#if message}<p class="notice" role="status">{message}</p>{/if}
  </form>
  <p class="small">🔒 {t('profile.ask')}</p>
{/if}

<style>
  .trophies { display: grid; grid-template-columns: repeat(auto-fill, minmax(8.5rem, 1fr)); gap: 0.6rem; }
  .trophy { display: grid; justify-items: center; text-align: center; gap: 0.15rem; padding: 0.6rem; border-radius: 1rem; background: #fff; box-shadow: 0 2px 6px rgb(0 0 0 / 0.1); }
  .trophy.locked img { filter: grayscale(1); opacity: 0.45; }
  .stats { grid-template-columns: repeat(auto-fill, minmax(10rem, 1fr)); }
  .icon { font-size: 2.4rem; }
  strong { font-size: 1.4rem; }
</style>
