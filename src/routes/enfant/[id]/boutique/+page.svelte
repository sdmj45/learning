<script lang="ts">
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import E from '$lib/components/E.svelte';
  import Mascot from '$lib/components/Mascot.svelte';
  import { childAttempts, db, type Child } from '$lib/db';
  import { level } from '$lib/fun';
  import { t } from '$lib/i18n';
  import { childRewards } from '$lib/stars';
  import { CATALOG, CHEST_PRICE, GIFTS, GIFT_PRICE, SETS, ROOM_ICONS, applyOutfit, available, balance, buy, canBuy, chestsOf, chosen, collectionCount, gift, nextChest, nextGiftSent, nextRoom, rarity, roomPrice, roomsOf, setProgress, titlesOf, toggleWorn, tryOn, wornNow, type Accessory } from '../../../../engine/shop';
  import FxBurst from '$lib/components/FxBurst.svelte';
  import { playSfx } from '$lib/fun';
  import { previewTrack, setCustomTrack } from '$lib/music';

  const childId = page.params.id!;
  let child = $state<Child>();
  let earned = $state(0);
  let best = $state(0);
  let owned = $state<string[]>([]);
  let paid = $state<Record<string, number>>({});
  let outfits = $state<string[][]>([]);
  let tab = $state<'all' | 'gear' | 'aura' | 'scene' | 'collect' | 'sound' | 'style' | 'home' | 'gifts' | 'closet' | 'sets'>('all');
  let siblings = $state<Child[]>([]);
  let demoFx = $state<{ emoji: string; img?: string; n: number }>();
  let acting = $state('');
  let worn = $state<string[]>([]);
  /** Objet en essai (pas encore acheté) : on voit Couyaya le porter. */
  let trying = $state<string>();
  let message = $state('');
  const left = $derived(balance(earned, owned, paid));
  const girl = $derived(child?.gender === 'girl');
  /** Ce que Couyaya porte à l'écran : ses habits, plus l'objet en essai (qui n'est pas encore possédé). */
  const shownOn = $derived(trying ? tryOn(trying, wornNow(owned, worn)) : wornNow(owned, worn));
  const titles = $derived(titlesOf(owned));

  onMount(async () => {
    child = await db.children.get(childId);
    const r = childRewards(await childAttempts(childId));
    earned = r.stars;
    best = r.best;
    owned = child?.owned ?? [];
    paid = child?.paid ?? {};
    outfits = child?.outfits ?? [];
    siblings = (await db.children.toArray()).filter((c) => c.id !== childId);
    worn = wornNow(owned, child?.worn);
  });

  /** L'air choisi remplace tout de suite la musique de fond. */
  const applyMusic = () => setCustomTrack(chosen(wornNow(owned, worn), 'music')?.id);

  async function save() {
    // Les états Svelte sont des proxys : IndexedDB ne sait pas les copier, on enregistre des copies simples.
    await db.children.update(childId, { owned: $state.snapshot(owned), worn: $state.snapshot(worn), paid: $state.snapshot(paid), outfits: $state.snapshot(outfits) });
    applyMusic();
  }
  async function purchase(id: string) {
    const r = buy(id, earned, owned, paid);
    if (r.owned === owned) return;
    const before = { owned, paid, worn, titles: titles.length };
    owned = r.owned;
    paid = r.paid;
    trying = undefined;
    // Habits, auras et décors se portent tout de suite ; les trésors rejoignent la collection.
    worn = toggleWorn(id, owned, worn);
    try {
      await save();
      message = id.startsWith('chest:') ? t('shop.chestOpen', { gift: gift(id) }) : t('shop.bought');
      if (titlesOf(owned).length > before.titles) message = t('shop.setDone');
    } catch {
      // Rien n'a été enregistré : on annule l'achat plutôt que de le perdre en silence.
      ({ owned, paid, worn } = before);
      message = t('shop.saveError');
    }
  }
  const buyChest = () => purchase(nextChest(owned));
  const KINDS: Record<string, string[]> = {
    gear: ['gear', 'pet'], aura: ['aura'], scene: ['scene'], collect: ['collect'],
    sound: ['music', 'sfx', 'fx'], style: ['theme', 'move', 'frame'], home: ['home']
  };
  const shown = $derived(
    CATALOG.filter((i) => available(i, owned) && (tab === 'all' || (KINDS[tab] ?? []).includes(i.kind))).sort(
      (a, b) => Number(owned.includes(a.id)) - Number(owned.includes(b.id)) || a.price - b.price
    )
  );
  const tabs = ['all', 'gear', 'aura', 'scene', 'collect', 'sound', 'style', 'home', 'gifts', 'closet', 'sets'] as const;
  const received = $derived(child?.received ?? []);
  const treasures = $derived([...CATALOG.filter((i) => i.kind === 'collect' && owned.includes(i.id)).map((i) => i.emoji!), ...chestsOf(owned).map((id) => gift(id)), ...received.map((r) => r.emoji)]);
  const icon = (i: Accessory) => i.emoji ?? '';
  /** Objets possédés qu'on peut porter (les trésors se rangent dans la collection). */
  const wardrobe = $derived(CATALOG.filter((i) => owned.includes(i.id) && i.slot !== 'none'));
  /** Se voit sur Couyaya (essai) : habits, auras, décors, compagnons, cadres. */
  const tryable = (i: Accessory) => i.slot !== 'none' && !['music', 'sfx', 'fx', 'move', 'theme'].includes(i.kind);
  /** Se goûte en une démonstration : un air, un bruitage, un effet, un mouvement. */
  const demoable = (i: Accessory) => ['music', 'sfx', 'fx', 'move'].includes(i.kind);
  function demo(i: Accessory) {
    if (i.kind === 'music') previewTrack(i.id);
    else if (i.kind === 'sfx') playSfx(i.id);
    else if (i.kind === 'fx') demoFx = { emoji: i.emoji!, img: i.img, n: (demoFx?.n ?? 0) + 1 };
    else if (i.kind === 'move') {
      acting = i.id;
      setTimeout(() => (acting = ''), 2500);
    }
  }
  /** Maison : meubles possédés, répartis dans les pièces (une de départ + celles qu'on achète). */
  const furniture = $derived(CATALOG.filter((i) => i.kind === 'home' && owned.includes(i.id)));
  const ROOM_BGS = ['room-living', 'room-garden', 'room-sky', 'room-space'];
  const roomCount = $derived(1 + roomsOf(owned).length);
  const rooms = $derived(Array.from({ length: roomCount }, (_, r) => ({ icon: r === 0 ? '🛋️' : ROOM_ICONS[(r - 1) % ROOM_ICONS.length], bg: ROOM_BGS[r % ROOM_BGS.length], things: furniture.filter((_, i) => i % roomCount === r) })));
  const buyRoom = () => purchase(nextRoom(owned));
  /** Cadeau pour un frère ou une sœur : il le trouve dans sa collection, sans rien payer. */
  async function giveTo(sibling: Child) {
    const id = nextGiftSent(owned);
    if (!canBuy(id, earned, owned, paid)) return;
    const emoji = GIFTS[(Number(id.slice(9)) * 5 + sibling.displayName.length) % GIFTS.length];
    await purchase(id);
    if (!owned.includes(id)) return;
    await db.children.update(sibling.id, { received: [...(sibling.received ?? []), { from: child?.displayName ?? '', emoji }] });
    siblings = (await db.children.toArray()).filter((c) => c.id !== childId);
    message = t('shop.giftSent', { name: sibling.displayName, emoji });
  }
  async function wear(id: string) {
    worn = toggleWorn(id, owned, worn);
    message = '';
    await save();
  }
  async function undress() {
    worn = [];
    await save();
  }
  async function saveOutfit(n: number) {
    const next = [...outfits];
    next[n] = [...worn];
    outfits = next;
    message = t('shop.outfitSaved', { n: n + 1 });
    await save();
  }
  async function wearOutfit(n: number) {
    worn = applyOutfit(outfits[n] ?? [], owned);
    await save();
  }
  const pickTab = (k: typeof tabs[number]) => {
    tab = k;
    trying = undefined;
  };
</script>

<p><a class="button" href="/enfant/{childId}">← {t('back')}</a></p>
<h1>🛍️ {t('shop.title')}</h1>
{#if child}
  <div class="card shop-head">
    <Mascot level={level(best)} size={170} {girl} worn={shownOn} action={acting} />
    {#key demoFx?.n}{#if demoFx}<FxBurst emoji={demoFx.emoji} img={demoFx.img} />{/if}{/key}
    <div>
      <p class="coins"><E t="⭐" /> <strong>{left}</strong> <small>{t('shop.balance')}</small></p>
      <p class="small">{t('shop.hint')}</p>
      <p class="small"><progress max={CATALOG.length} value={collectionCount(owned)} aria-label={t('shop.progress')}></progress> {t('shop.progress')} : {collectionCount(owned)}/{CATALOG.length}</p>
      {#if titles.length}<p class="titles">{#each titles as id (id)}<span class="badge">🏅 {t(`shop.title.${id}`)}</span> {/each}</p>{/if}
      {#if trying}
        <p class="notice" role="status">
          👀 {t('shop.trying', { name: t(`shop.acc.${trying}`) })}
          {#if canBuy(trying, earned, owned, paid)}<button class="primary" onclick={() => purchase(trying!)}>{t('shop.buy')}</button>{/if}
          <button onclick={() => (trying = undefined)}>{t('shop.cancelTry')}</button>
        </p>
      {:else if message}<p class="notice pop" role="status">{message}</p>{/if}
    </div>
  </div>
  <div class="tabs" role="tablist">
    {#each tabs as k (k)}<button role="tab" aria-selected={tab === k} class:primary={tab === k} onclick={() => pickTab(k)}>{t(`shop.tab.${k}`)}</button>{/each}
  </div>
  {#if treasures.length && tab !== 'closet' && tab !== 'sets'}<p class="treasures" aria-label={t('shop.tab.collect')}>{treasures.join(' ')}</p>{/if}

  {#if tab === 'closet'}
    <div class="card">
      <h2>{t('shop.closet')}</h2>
      {#if wardrobe.length === 0}<p>{t('shop.closetEmpty')}</p>{/if}
      <div class="shop">
        {#each wardrobe as item (item.id)}
          <div class="card item {rarity(item.price)}" class:have={worn.includes(item.id)}>
            {@render art(item)}
            <strong>{t(`shop.acc.${item.id}`)}</strong>
            <button class:primary={!worn.includes(item.id)} onclick={() => wear(item.id)}>{worn.includes(item.id) ? t('shop.unwear') : t('shop.wear')}</button>
          </div>
        {/each}
      </div>
      <p><button onclick={undress} disabled={worn.length === 0}>{t('shop.undressAll')}</button></p>
      <h3>{t('shop.outfits')}</h3>
      <div class="outfits">
        {#each [0, 1, 2] as n (n)}
          <div class="card item">
            <strong>{t('shop.outfit', { n: n + 1 })}</strong>
            <small>{outfits[n]?.length ? outfits[n].map((id) => t(`shop.acc.${id}`)).join(', ') : t('shop.outfitEmpty')}</small>
            <button onclick={() => saveOutfit(n)} disabled={worn.length === 0}>{t('shop.outfitSave')}</button>
            <button class="primary" onclick={() => wearOutfit(n)} disabled={!outfits[n]?.length}>{t('shop.wear')}</button>
          </div>
        {/each}
      </div>
    </div>
  {:else if tab === 'gifts'}
    <div class="card">
      <h2>🎁 {t('shop.tab.gifts')}</h2>
      <p>{t('shop.giftHint', { n: GIFT_PRICE })}</p>
      {#if siblings.length === 0}<p>{t('shop.giftNone')}</p>{/if}
      {#each siblings as sib (sib.id)}
        <p><button class="primary" disabled={left < GIFT_PRICE} onclick={() => giveTo(sib)}>🎁 {t('shop.giftTo', { name: sib.displayName })} · <E t="⭐" /> {GIFT_PRICE}</button></p>
      {/each}
      {#if received.length}<h3>{t('shop.giftsReceived')}</h3><p class="treasures">{received.map((r) => `${r.emoji} (${r.from})`).join('  ')}</p>{/if}
    </div>
  {:else if tab === 'sets'}
    <div class="sets">
      {#each SETS as set (set.id)}
        {@const done = setProgress(set, owned) === set.items.length}
        <div class="card set" class:have={done}>
          <strong>{done ? '🏅' : '🎯'} {t(`shop.title.${set.id}`)}</strong>
          <progress max={set.items.length} value={setProgress(set, owned)}></progress>
          <small>{setProgress(set, owned)}/{set.items.length} · {set.items.map((id) => (owned.includes(id) ? '✅' : '⬜') + ' ' + t(`shop.acc.${id}`)).join(' · ')}</small>
        </div>
      {/each}
    </div>
  {:else}
    {#if tab === 'home'}
      <div class="rooms">
        {#each rooms as room, r (r)}
          <div class="card room" style:background-image="url(/clay/{room.bg}.webp)"><span class="things">{#each room.things as f (f.id)}<img src="/clay/{f.img}.webp" alt={f.emoji} width="64" height="64" loading="lazy" draggable="false" />{:else}<span class="big">{room.icon}</span>{/each}</span></div>
        {/each}
        <button disabled={!canBuy(nextRoom(owned), earned, owned, paid)} onclick={() => purchase(nextRoom(owned))}>🏠 {t('shop.addRoom')} · <E t="⭐" /> {roomPrice(nextRoom(owned))}</button>
      </div>
    {/if}
    <div class="shop">
      {#if tab === 'all' || tab === 'collect'}
      <div class="card item rare chest" class:locked={left < CHEST_PRICE}>
        <span class="big">🎁</span>
        <strong>{t('shop.chest')}</strong>
        <small>{t('shop.chestHint', { n: chestsOf(owned).length })}</small>
        <button disabled={left < CHEST_PRICE} onclick={buyChest}><E t="⭐" /> {CHEST_PRICE}</button>
        {#if left < CHEST_PRICE}<small class="missing">{t('shop.missing', { n: CHEST_PRICE - left })}</small>{/if}
      </div>
      {/if}
      {#each shown as item (item.id)}
        {@const have = owned.includes(item.id)}
        {@const ok = canBuy(item.id, earned, owned, paid)}
        <div class="card item {rarity(item.price)}" class:have class:locked={!have && !ok} class:trying={trying === item.id}>
          {@render art(item)}
          <strong>{t(`shop.acc.${item.id}`)}</strong>
          <small class="tag">{t(`shop.rarity.${rarity(item.price)}`)}{#if item.season} · ⏳ {t('shop.limited')}{/if}</small>
          {#if have}
            {#if item.slot === 'none'}<span class="owned">✓ {t('shop.owned')}</span>
            {:else}<button class="primary" onclick={() => wear(item.id)}>{worn.includes(item.id) ? t('shop.unwear') : t('shop.wear')}</button>{/if}
          {:else}
            {#if demoable(item)}<button class="try" onclick={() => demo(item)}>▶ {t('shop.demo')}</button>{/if}
            {#if tryable(item)}<button class="try" onclick={() => (trying = trying === item.id ? undefined : item.id)}>👀 {t('shop.try')}</button>{/if}
            <button disabled={!ok} onclick={() => purchase(item.id)}><E t="⭐" /> {item.price}</button>
            {#if !ok}<small class="missing">{t('shop.missing', { n: item.price - left })}</small>{/if}
          {/if}
        </div>
      {/each}
    </div>
  {/if}
{/if}

{#snippet art(item: Accessory)}
  {#if item.kind === 'collect' && !item.img}<span class="big">{icon(item)}</span>
  {:else if item.kind === 'aura' && !item.img}<span class="big orb" style:--glow={item.glow} class:spin={item.spin}></span>
  {:else if item.kind === 'scene'}<span class="big orb" style:background={item.bg}></span>
  {:else if item.img && item.kind !== 'theme' && item.kind !== 'pet'}<img src="/clay/{item.img}.webp" alt="" width="96" height="96" loading="lazy" draggable="false" />
  {:else if ['music', 'sfx', 'fx', 'move', 'home', 'room'].includes(item.kind)}<span class="big">{icon(item)}</span>
  {:else if item.kind === 'theme' || item.kind === 'frame'}<span class="big orb" style:background={item.bg}><span class="in">{icon(item)}</span></span>
  {:else if item.kind === 'pet'}<img src="/clay/{item.emoji}.webp" alt="" width="96" height="96" loading="lazy" draggable="false" />
  {:else}<img src="/clay/acc-{item.base ?? item.id}.webp" style:filter={item.filter} alt="" width="96" height="96" loading="lazy" draggable="false" />{/if}
{/snippet}

<style>
  .rooms { display: flex; gap: 0.6rem; flex-wrap: wrap; align-items: center; margin-top: 0.8rem; }
  .room { display: grid; align-content: end; min-width: 11rem; min-height: 7.5rem; background: center / cover; border-radius: 1rem; }
  .things { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.1rem; }
  .things img { width: 3.2rem; height: auto; filter: drop-shadow(0 2px 2px rgb(0 0 0 / 0.3)); }
  .orb .in { display: grid; place-items: center; height: 100%; font-size: 2rem; }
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
  .try { background: #fff7d6; border-color: #e5c34a; }
  .trying { outline: 3px dashed #e5a400; }
  .titles { margin: 0.2rem 0; }
  .sets { display: grid; gap: 0.6rem; margin-top: 0.8rem; }
  .set { display: grid; gap: 0.3rem; }
  .outfits { display: grid; grid-template-columns: repeat(auto-fill, minmax(11rem, 1fr)); gap: 0.6rem; }
  .owned { font-weight: 800; color: #2a9d6a; }
  .item.have { outline: 3px solid #46c28e; }
</style>
