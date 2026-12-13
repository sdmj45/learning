<script lang="ts">
  import { onMount } from 'svelte';
  import Mascot from '$lib/components/Mascot.svelte';
  import InstallButton from '$lib/components/InstallButton.svelte';
  import PinPad from '$lib/components/PinPad.svelte';
  import NameTag from '$lib/components/NameTag.svelte';
  import { childAttempts, createFamily, db, type Child } from '$lib/db';
  import { level } from '$lib/fun';
  import { childRewards } from '$lib/stars';
  import { t } from '$lib/i18n';
  import { petName } from '$lib/pet';

  let loaded = $state(false);
  let stars = $state<Record<string, number>>({});
  let score = $state<Record<string, number>>({});
  let best = $state<Record<string, number>>({});
  let children = $state<Child[]>([]);
  let pin = $state('');
  let problem = $state(false);
  const year = new Date().getFullYear();
  let forms = $state<Omit<Child, 'id'>[]>([
    { displayName: '', birthYear: year - 10, schoolLevel: 'CM2', gender: 'boy' },
    { displayName: '', birthYear: year - 5, schoolLevel: 'GS', gender: 'girl' }
  ]);

  onMount(async () => {
    children = await db.children.toArray();
    for (const c of children) {
      const reward = childRewards(await childAttempts(c.id));
      stars[c.id] = reward.stars;
      score[c.id] = reward.points;
      best[c.id] = reward.best;
    }
    loaded = true;
  });

  async function setup(event: SubmitEvent) {
    event.preventDefault();
    problem = !/^\d{4}$/.test(pin) || forms.some((f) => !f.displayName.trim());
    if (problem) return;
    await createFamily(pin, forms.map((f) => ({ ...f, displayName: f.displayName.trim() })));
    navigator.storage?.persist?.();
    children = await db.children.toArray();
  }
</script>

<header class="brand">
  <img src="/couyaya-logo.png" alt="Couyaya" width="180" />
  <h1>LearnNest</h1>
  <p class="chip">{t('app.tagline')}</p>
</header>

{#if loaded && children.length === 0}
  <form onsubmit={setup}>
    <h2>{t('setup.title')}</h2>
    {#each forms as form, i (i)}
      <fieldset class="card row">
        <legend>{t('setup.child', { n: i + 1 })}</legend>
        <label>{t('setup.name')} <input bind:value={form.displayName} maxlength="30" /></label>
        <label>{t('setup.year')} <input type="number" bind:value={form.birthYear} min={year - 15} max={year - 3} /></label>
        <label>{t('setup.gender')}
          <select bind:value={form.gender}>
            <option value="boy">{t('setup.boy')}</option>
            <option value="girl">{t('setup.girl')}</option>
          </select>
        </label>
        <label>{t('setup.level')} <input bind:value={form.schoolLevel} maxlength="10" size="6" /></label>
      </fieldset>
    {/each}
    <PinPad bind:value={pin} label={t('setup.pin')} />
    {#if problem}<p class="notice">{t('setup.invalid')}</p>{/if}
    <button class="primary">{t('setup.start')}</button>
  </form>
{:else if loaded}
  <h2>{t('who')}</h2>
  <div class="grid bounce">
    {#each children as child (child.id)}
      <a class="card tile" href="/enfant/{child.id}">
        <Mascot level={level(best[child.id] ?? 0)} girl={child.gender === 'girl'} />
        <h2><NameTag name={child.displayName} girl={child.gender === 'girl'} size={1.6} /></h2>
        <span>{t('pet.level', { n: level(best[child.id] ?? 0), pet: petName(child) })} · ⭐ {stars[child.id] ?? 0} · 🏆 {score[child.id] ?? 0}</span>
      </a>
    {/each}
  </div>
{/if}

{#if loaded}
  <div class="row" style="margin-top:1rem"><InstallButton /></div>
{/if}
