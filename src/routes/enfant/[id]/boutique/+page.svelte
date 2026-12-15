<script lang="ts">
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import E from '$lib/components/E.svelte';
  import Mascot from '$lib/components/Mascot.svelte';
  import { childAttempts, db, type Child } from '$lib/db';
  import { level } from '$lib/fun';
  import { t } from '$lib/i18n';
  import { childRewards } from '$lib/stars';
  import { CATALOG, CHEST_PRICE, accessory, balance, buy, canBuy, chestsOf, gift, nextChest, price, rarity, toggleWorn, wornNow, type Accessory } from '../../../../engine/shop';

  const childId = page.params.id!;
  let child = $state<Child>();
  let earned = $state(0);
  let best = $state(0);
  let owned = $state<string[]>([]);
  let paid = $state<Record<string, number>>({});
  let tab = $state<'all' | 'gear' | 'aura' | 'scene' | 'collect'>('all');
  let worn = $state<string[]>([]);
  let message = $state('');
  const left = $derived(balance(earned, owned, paid));
  const girl = $derived(child?.gender === 'girl');

  onMount(async () => {
    child = await db.children.get(childId);
    const r = childRewards(await childAttempts(childId));
    earned = r.stars;
    best = r.best;
    owned = child?.owned ?? [];
    paid = child?.paid ?? {};
    worn = wornNow(owned, child?.worn);
  });

  async function save() {
    // Les états Svelte sont des proxys : IndexedDB ne sait pas les copier, on enregistre des copies simples.
    await db.children.update(childId, { owned: $state.snapshot(owned), worn: $state.snapshot(worn), paid: $state.snapshot(paid) });
  }
  async function purchase(id: string) {
    const r = buy(id, earned, owned, paid);
    if (r.owned === owned) return;
    const before = { owned, paid, worn };
    owned = r.owned;
    paid = r.paid;
    // Habits, auras et décors se portent tout de suite ; les trésors rejoignent la collection.
    worn = toggleWorn(id, owned, worn);
    try {
      await save();
      message = id.startsWith('chest:') ? t('shop.chestOpen', { gift: gift(id) }) : t('shop.bought');
    } catch {
      // Rien n'a été enregistré : on annule l'achat plutôt que de le perdre en silence.
      ({ owned, paid, worn } = before);
      message = t('shop.saveError');
    }
  }
  const buyChest = () => purchase(nextChest(owned));
  const shown = $derived(
    CATALOG.filter((i) => tab === 'all' || i.kind === tab || (tab === 'gear' && i.kind === 'pet')).sort((a, b) => Number(owned.includes(a.id)) - Number(owned.includes(b.id)) || a.price - b.price)
  );
  const tabs = ['all', 'gear', 'aura', 'scene', 'collect'] as const;
  const treasures = $derived([...CATALOG.filter((i) => i.kind === 'collect' && owned.includes(i.id)).map((i) => i.emoji!), ...chestsOf(owned).map((id) => gift(id))]);
  const icon = (i: Accessory) => i.emoji ?? '';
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
  <div class="tabs" role="tablist">
    {#each tabs as k (k)}<button role="tab" aria-selected={tab === k} class:primary={tab === k} onclick={() => (tab = k)}>{t(`shop.tab.${k}`)}</button>{/each}
  </div>
  {#if treasures.length}<p class="treasures" aria-label={t('shop.tab.collect')}>{treasures.join(' ')}</p>{/if}
  <div class="shop">
    <div class="card item rare chest" class:locked={left < CHEST_PRICE}>
      <span class="big">🎁</span>
      <strong>{t('shop.chest')}</strong>
      <small>{t('shop.chestHint', { n: chestsOf(owned).length })}</small>
      <button disabled={left < CHEST_PRICE} onclick={buyChest}><E t="⭐" /> {CHEST_PRICE}</button>
      {#if left < CHEST_PRICE}<small class="missing">{t('shop.missing', { n: CHEST_PRICE - left })}</small>{/if}
    </div>
    {#each shown as item (item.id)}
      {@const have = owned.includes(item.id)}
      {@const ok = canBuy(item.id, earned, owned, paid)}
      <div class="card item {rarity(item.price)}" class:have class:locked={!have && !ok}>
        {#if item.kind === 'collect'}<span class="big">{icon(item)}</span>
        {:else if item.kind === 'aura'}<span class="big orb" style:--glow={item.glow} class:spin={item.spin}></span>
        {:else if item.kind === 'scene'}<span class="big orb" style:background={item.bg}></span>
        {:else if item.kind === 'pet'}<img src="/clay/{item.emoji}.webp" alt="" width="96" height="96" loading="lazy" draggable="false" />
        {:else}<img src="/clay/acc-{item.base ?? item.id}.webp" style:filter={item.filter} alt="" width="96" height="96" loading="lazy" draggable="false" />{/if}
        <strong>{t(`shop.acc.${item.id}`)}</strong>
        <small class="tag">{t(`shop.rarity.${rarity(item.price)}`)}</small>
        {#if have}
          {#if item.slot === 'none'}<span class="owned">✓ {t('shop.owned')}</span>
          {:else}<button class="primary" onclick={() => wear(item.id)}>{worn.includes(item.id) ? t('shop.unwear') : t('shop.wear')}</button>{/if}
        {:else}
          <button disabled={!ok} onclick={() => purchase(item.id)}><E t="⭐" /> {item.price}</button>
          {#if !ok}<small class="missing">{t('shop.missing', { n: item.price - left })}</small>{/if}
        {/if}
      </div>
    {/each}
  </div>
{/if}

<style>
  .shop-head { display: flex; gap: 1rem; align-items: center; flex-wrap: wrap; justify-content: center; }
  .coins { font-size: 1.6rem; margin: 0; }
  .tabs { display: flex; gap: 0.4rem; flex-wrap: wrap; margin-top: 0.8rem; }
  .treasures { font-size: 1.8rem; margin: 0.4rem 0 0; letter-spacing: 0.15em; word-break: break-all; }
  .shop { display: grid; grid-template-columns: repeat(auto-fill, minmax(9rem, 1fr)); gap: 0.7rem; margin-top: 0.8rem; }
  .item { display: grid; justify-items: center; gap: 0.3rem; text-align: center; border: 3px solid transparent; }
  .item img { object-fit: contain; }
  .big { font-size: 3.4rem; line-height: 96px; height: 96px; width: 96px; display: block; }
  .orb { border-radius: 50%; width: 80px; height: 80px; line-height: 80px; margin: 8px; box-shadow: inset 0 0 0 3px #fff8; }
  .orb[style*='--glow'] { background: radial-gradient(circle, #fff, var(--glow)); box-shadow: 0 0 18px var(--glow); }
  .orb.spin { animation: orbhue 4s linear infinite; }
  @keyframes orbhue { to { filter: hue-rotate(360deg); } }
  .tag { font-weight: 800; font-size: 0.8rem; text-transform: uppercase; letter-spacing: 0.04em; }
  .rare { border-color: #5aa9ff; }
  .epic { border-color: #b46cff; box-shadow: 0 0 10px #b46cff66; }
  .legendary { border-color: #ffb400; box-shadow: 0 0 16px #ffb400aa; animation: shine 2.4s ease-in-out infinite; }
  @keyframes shine { 50% { box-shadow: 0 0 26px #ffd84acc; } }
  .common .tag { color: #6b7a99; } .rare .tag { color: #2d7be0; } .epic .tag { color: #8a3fe0; } .legendary .tag { color: #d98a00; }
  .locked { filter: grayscale(1); opacity: 0.9; background: #e6e9ef; animation: none; box-shadow: none; }
  .item button:disabled { color: var(--navy, #1d3b6b); opacity: 1; background: #e9f0fb; border-color: #9db4dc; }
  .missing { font-weight: 800; color: var(--navy, #1d3b6b); font-size: 1rem; }
  .owned { font-weight: 800; color: #2a9d6a; }
  .item.have { outline: 3px solid #46c28e; }
</style>
