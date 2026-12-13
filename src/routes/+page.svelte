<script lang="ts">
  import { onMount } from 'svelte';
  import Mascot from '$lib/components/Mascot.svelte';
  import { childAttempts, createFamily, db, type Child } from '$lib/db';
  import { level } from '$lib/fun';
  import { childRewards } from '$lib/stars';
  import { t } from '$lib/i18n';

  let loaded = $state(false);
  let stars = $state<Record<string, number>>({});
  let score = $state<Record<string, number>>({});
  let best = $state<Record<string, number>>({});
  let children = $state<Child[]>([]);
  let pin = $state('');
  let problem = $state(false);
  const year = new Date().getFullYear();
  let forms = $state([
    { displayName: '', birthYear: year - 10, schoolLevel: 'CM2' },
    { displayName: '', birthYear: year - 5, schoolLevel: 'GS' }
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

<h1>LearnNest <span class="small">{t('app.tagline')}</span></h1>

{#if loaded && children.length === 0}
  <form onsubmit={setup}>
    <h2>{t('setup.title')}</h2>
    {#each forms as form, i (i)}
      <fieldset class="card row">
        <legend>{t('setup.child', { n: i + 1 })}</legend>
        <label>{t('setup.name')} <input bind:value={form.displayName} maxlength="30" /></label>
        <label>{t('setup.year')} <input type="number" bind:value={form.birthYear} min={year - 15} max={year - 3} /></label>
        <label>{t('setup.level')} <input bind:value={form.schoolLevel} maxlength="10" size="6" /></label>
      </fieldset>
    {/each}
    <p><label>{t('setup.pin')} <input type="password" inputmode="numeric" maxlength="4" bind:value={pin} /></label></p>
    {#if problem}<p class="notice">{t('setup.invalid')}</p>{/if}
    <button class="primary">{t('setup.start')}</button>
  </form>
{:else if loaded}
  <h2>{t('who')}</h2>
  <div class="grid bounce">
    {#each children as child (child.id)}
      <a class="card tile" href="/enfant/{child.id}">
        <Mascot level={level(best[child.id] ?? 0)} />
        <h2>{child.displayName}</h2>
        <span>{t('pet.level', { n: level(best[child.id] ?? 0) })} · ⭐ {stars[child.id] ?? 0} · 🏆 {score[child.id] ?? 0}</span>
      </a>
    {/each}
  </div>
  <p><a href="/parent">{t('parent.space')}</a></p>
{/if}
