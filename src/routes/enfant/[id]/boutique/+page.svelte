<script lang="ts">
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import E from '$lib/components/E.svelte';
  import Mascot from '$lib/components/Mascot.svelte';
  import { childAttempts, db, type Child } from '$lib/db';
  import { level } from '$lib/fun';
  import { t } from '$lib/i18n';
  import { childRewards } from '$lib/stars';
  import { CATALOG, balance, buy, canBuy, toggleWorn, wornNow } from '../../../../engine/shop';

  const childId = page.params.id!;
  let child = $state<Child>();
  let earned = $state(0);
  let best = $state(0);
  let owned = $state<string[]>([]);
  let worn = $state<string[]>([]);
  let message = $state('');
  const left = $derived(balance(earned, owned));
  const girl = $derived(child?.gender === 'girl');

  onMount(async () => {
    child = await db.children.get(childId);
    const r = childRewards(await childAttempts(childId));
    earned = r.stars;
    best = r.best;
    owned = child?.owned ?? [];
    worn = wornNow(owned, child?.worn);
  });

  async function save() {
    await db.children.update(childId, { owned, worn });
  }
  async function purchase(id: string) {
    const next = buy(id, earned, owned);
    if (next === owned) return;
    owned = next;
    worn = toggleWorn(id, owned, worn);
    message = t('shop.bought');
    await save();
  }
  async function wear(id: string) {
    worn = toggleWorn(id, owned, worn);
    message = '';
    await save();
  }
</script>

<p><a class="button" href="/enfant/{childId}">← {t('back')}</a></p>
<h1>🛍️ {t('shop.title')}</h1>
{#if child}
  <div class="card shop-head">
    <Mascot level={level(best)} size={170} {girl} worn={wornNow(owned, worn)} />
    <div>
      <p class="coins"><E t="⭐" /> <strong>{left}</strong> <small>{t('shop.balance')}</small></p>
      <p class="small">{t('shop.hint')}</p>
      {#if message}<p class="notice pop" role="status">{message}</p>{/if}
    </div>
  </div>
  <div class="shop">
    {#each [...CATALOG].sort((a, b) => a.price - b.price) as item (item.id)}
      {@const have = owned.includes(item.id)}
      <div class="card item" class:have>
        <img src="/clay/acc-{item.base ?? item.id}.webp" style:filter={item.filter} alt="" width="96" height="96" loading="lazy" draggable="false" />
        <strong>{t(`shop.acc.${item.id}`)}</strong>
        {#if have}
          <button class="primary" onclick={() => wear(item.id)}>{worn.includes(item.id) ? t('shop.unwear') : t('shop.wear')}</button>
        {:else}
          <button disabled={!canBuy(item.id, earned, owned)} onclick={() => purchase(item.id)}><E t="⭐" /> {item.price}</button>
          {#if left < item.price}<small class="missing">{t('shop.missing', { n: item.price - left })}{#if item.price - left <= 8} <E t={'⭐'.repeat(item.price - left)} />{/if}</small>{/if}
        {/if}
      </div>
    {/each}
  </div>
{/if}

<style>
  .shop-head { display: flex; gap: 1rem; align-items: center; flex-wrap: wrap; justify-content: center; }
  .coins { font-size: 1.6rem; margin: 0; }
  .shop { display: grid; grid-template-columns: repeat(auto-fill, minmax(9rem, 1fr)); gap: 0.7rem; margin-top: 0.8rem; }
  .item { display: grid; justify-items: center; gap: 0.3rem; text-align: center; }
  .item img { object-fit: contain; }
  .item button:disabled { color: var(--navy, #1d3b6b); opacity: 1; background: #e9f0fb; border-color: #9db4dc; }
  .missing { font-weight: 800; color: var(--navy, #1d3b6b); font-size: 1rem; }
  .item.have { outline: 3px solid #46c28e; }
</style>
