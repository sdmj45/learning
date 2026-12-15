<script lang="ts">
  import E from '$lib/components/E.svelte';
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import Mascot from '$lib/components/Mascot.svelte';
  import { wornNow } from '../../../../engine/shop';
  import PinPad from '$lib/components/PinPad.svelte';
  import NameTag from '$lib/components/NameTag.svelte';
  import { activities, subjects } from '$lib/content';
  import { ACHIEVEMENTS, earned } from '../../../../engine/achievements';
  import { childAttempts, db, hashPin, type Child } from '$lib/db';
  import { STICKERS, level, stickerCount } from '$lib/fun';
  import { t } from '$lib/i18n';
  import { childJourney } from '$lib/levels';
  import { petName, petTitle } from '$lib/pet';
  import { setCode } from '$lib/session';
  import { childRewards } from '$lib/stars';
  import type { Attempt } from '../../../../engine/types';

  const childId = page.params.id!;
  const year = new Date().getFullYear();
  let child = $state.raw<Child>();
  let attempts = $state.raw<Attempt[]>([]);
  let form = $state({ displayName: '', petName: '', age: 0, schoolLevel: '', gender: 'boy' as 'boy' | 'girl' });
  const subjectByActivity = new Map(activities.map((a) => [a.id, a.subject]));
  const won = $derived(earned(attempts, (id) => subjectByActivity.get(id), subjects, new Date().getTimezoneOffset()));
  let message = $state('');
  let changingCode = $state(false);
  let newCode = $state('');
  let codeMessage = $state('');

  $effect(() => {
    if (newCode.length === 4) void saveCode(newCode);
  });

  async function saveCode(value: string) {
    newCode = '';
    const ok = await setCode(childId, value);
    codeMessage = t(ok ? 'profile.saved' : 'login.taken');
    if (ok) changingCode = false;
  }
  let pin = $state('');
  /** L'âge choisit la carte : seul un parent peut le changer. */
  const ageChanged = $derived(!!child && form.age !== year - child.birthYear);

  onMount(async () => {
    const found = await db.children.get(childId);
    if (!found) return goto('/');
    attempts = await childAttempts(childId);
    child = found;
    form = { displayName: found.displayName, petName: petName(found), age: year - found.birthYear, schoolLevel: found.schoolLevel, gender: found.gender ?? 'boy' };
  });

  async function save(event: SubmitEvent) {
    event.preventDefault();
    const displayName = form.displayName.trim();
    if (!displayName || !(form.age >= 3 && form.age <= 15)) return void (message = t('profile.invalid'));
    if (ageChanged) {
      const family = await db.family.get('family');
      const ok = !!family && (await hashPin(pin, family.pinSalt)) === family.pinHash;
      pin = '';
      if (!ok) return void (message = t('p.badpin'));
    }
    // Vide ou nom d'origine : la mascotte suit le choix garçon ou fille.
    const typed = form.petName.trim();
    const custom = typed === 'Couyaya' || typed === 'Pip' || typed === 'Pia' ? '' : typed;
    const values = { displayName, petName: custom, birthYear: year - form.age, schoolLevel: form.schoolLevel.trim(), gender: form.gender };
    await db.children.update(childId, values);
    child = { ...child!, ...values };
    form.petName = petName(child);
    message = t('profile.saved');
  }

  const reward = $derived(childRewards(attempts));
  const map = $derived(childJourney(child?.birthYear ?? 0, attempts));
  const petLevel = $derived(level(reward.best));
  const girl = $derived(child?.gender === 'girl');
  const good = $derived(attempts.filter((a) => a.correct).length);
  const stats = $derived([
    { icon: '🗺️', label: t('profile.level'), value: `${Math.min(map.current + 1, map.levels.length)} / ${map.levels.length}` },
    { icon: '🐣', label: t('profile.pet', { pet: petName(child) }), value: `${petLevel} · ${t(petTitle(child, petLevel), { pet: petName(child) })}` },
    { icon: '🏆', label: t('profile.points'), value: reward.points },
    { icon: '⭐', label: t('profile.stars'), value: reward.stars },
    { icon: '✅', label: t('profile.good'), value: good },
    { icon: '📔', label: t('profile.stickers'), value: `${stickerCount(reward.stars)} / ${STICKERS.length}` }
  ]);
</script>

<p><a href="/enfant/{childId}">← {t('back')}</a></p>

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
    {#each subjects as subject (subject)}
      {@const levels = map.levels.filter((l) => l.activity.subject === subject)}
      {@const done = levels.filter((l) => l.done).length}
      <p>{t(`subject.${subject}`)} · {done} / {levels.length}<br /><progress max={levels.length || 1} value={done} style="width:100%"></progress></p>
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

  <p><button onclick={() => ((changingCode = !changingCode), (codeMessage = ''))}>🔑 {t('profile.code')}</button></p>
  {#if changingCode}<PinPad bind:value={newCode} label={t('profile.newcode')} />{/if}
  {#if codeMessage}<p class="notice" role="status">{codeMessage}</p>{/if}

  <h2>{t('profile.edit')}</h2>
  <form class="card row" onsubmit={save}>
    <label>{t('setup.name')} <input bind:value={form.displayName} maxlength="30" /></label>
    <label>🐤 {t('profile.petname')} <input bind:value={form.petName} maxlength="12" /></label>
    <label>{t('profile.age')} <input type="number" min="3" max="15" bind:value={form.age} /></label>
    {#if ageChanged}
      <PinPad bind:value={pin} label={t('profile.pin')} />
    {/if}
    <label>{t('setup.gender')}
      <select bind:value={form.gender}>
        <option value="boy">{t('setup.boy')}</option>
        <option value="girl">{t('setup.girl')}</option>
      </select>
    </label>
    <label>{t('setup.level')} <input bind:value={form.schoolLevel} maxlength="10" size="6" /></label>
    <button class="primary">{t('profile.save')}</button>
    {#if message}<p class="notice" role="status">{message}</p>{/if}
  </form>
{/if}

<style>
  .trophies { display: grid; grid-template-columns: repeat(auto-fill, minmax(8.5rem, 1fr)); gap: 0.6rem; }
  .trophy { display: grid; justify-items: center; text-align: center; gap: 0.15rem; padding: 0.6rem; border-radius: 1rem; background: #fff; box-shadow: 0 2px 6px rgb(0 0 0 / 0.1); }
  .trophy.locked img { filter: grayscale(1); opacity: 0.45; }
  .stats { grid-template-columns: repeat(auto-fill, minmax(10rem, 1fr)); }
  .icon { font-size: 2.4rem; }
  strong { font-size: 1.4rem; }
</style>
