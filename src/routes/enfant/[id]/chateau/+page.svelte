<script lang="ts">
  import E from '$lib/components/E.svelte';
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import { childAttempts, db, type Child } from '$lib/db';
  import { t } from '$lib/i18n';
  import { BRAND, petName } from '$lib/pet';
  import { speak } from '$lib/speech';
  import { childRewards } from '$lib/stars';
  import { CASTLE_PRICES, CASTLE_STAGES, CATALOG, DECOS, ROOM_ICONS, buy, balance, canBuy, castleStage, decoOf, nextCastle, nextRoom, roomPrice, roomsOf } from '../../../../engine/shop';

  type Pos = { id: string; x: number; y: number };
  const childId = page.params.id!;
  const ROOM_IMGS = ['room-hall', 'room-bedroom', 'room-kitchen', 'room-library', 'room-throne'];
  let child = $state<Child>();
  let earned = $state(0);
  let owned = $state<string[]>([]);
  let paid = $state<Record<string, number>>({});
  let layout = $state<Record<string, Pos[]>>({});
  let tab = $state<string>('castle');
  let building = $state(0);
  let message = $state('');
  let box = $state<HTMLElement>();
  let drag = $state<{ id: string; key: string } | undefined>();
  const young = $derived(!!child && new Date().getFullYear() - child.birthYear < 7);
  const pet = $derived(petName(child));
  const left = $derived(balance(earned, owned, paid));
  const stage = $derived(castleStage(owned));
  const roomCount = $derived(1 + roomsOf(owned).length);
  const roomKeys = $derived(Array.from({ length: roomCount }, (_, r) => `room:${r + 1}`));
  const furniture = $derived(CATALOG.filter((i) => i.kind === 'home' && owned.includes(i.id)));
  const decos = $derived(DECOS.filter((d) => owned.includes(d.id)));

  onMount(async () => {
    child = await db.children.get(childId);
    earned = childRewards(await childAttempts(childId)).stars;
    owned = child?.owned ?? [];
    paid = child?.paid ?? {};
    layout = child?.layout ?? {};
  });

  async function save(before?: { owned: string[]; paid: Record<string, number> }) {
    try {
      await db.children.update(childId, { owned: $state.snapshot(owned), paid: $state.snapshot(paid), layout: $state.snapshot(layout) });
    } catch {
      if (before) ({ owned, paid } = before);
      message = t('shop.saveError');
    }
  }

  const keyOf = (id: string) => (decoOf(id) ? 'garden' : undefined);
  /** Objets d'une pièce : ceux qu'on a déplacés, puis ceux qui n'ont pas encore de place (rangés par défaut). */
  function things(key: string): { id: string; img: string; x: number; y: number; size: number }[] {
    const placedElsewhere = new Set(Object.values(layout).flat().map((p) => p.id));
    const mine = (layout[key] ?? []).map((p) => ({ ...p }));
    const fresh =
      key === 'garden'
        ? decos.filter((d) => !placedElsewhere.has(d.id)).map((d) => d.id)
        : furniture.filter((f, i) => `room:${(i % roomCount) + 1}` === key && !placedElsewhere.has(f.id)).map((f) => f.id);
    const all = [...mine, ...fresh.map((id, i) => ({ id, x: 14 + (i % 4) * 22, y: 58 + Math.floor(i / 4) * 20 }))];
    return all.flatMap((p) => {
      const d = decoOf(p.id);
      const f = CATALOG.find((c) => c.id === p.id);
      if (d) return [{ ...p, img: `/castle/${d.img}.webp`, size: 18 }];
      if (f?.img) return [{ ...p, img: `/clay/${f.img}.webp`, size: 11 }];
      return [];
    });
  }
  function down(e: PointerEvent, id: string, key: string) {
    drag = { id, key };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }
  function move(e: PointerEvent) {
    if (!drag || !box) return;
    const r = box.getBoundingClientRect();
    const x = Math.min(95, Math.max(5, ((e.clientX - r.left) / r.width) * 100));
    const y = Math.min(95, Math.max(8, ((e.clientY - r.top) / r.height) * 100));
    const { id, key } = drag;
    const start = things(key);
    const rest = start.filter((p) => p.id !== id).map(({ id, x, y }) => ({ id, x, y }));
    layout = { ...layout, [key]: [...rest, { id, x, y }] };
  }
  async function up() {
    if (!drag) return;
    drag = undefined;
    await save();
  }

  async function upgrade() {
    const id = nextCastle(owned);
    if (!id || !canBuy(id, earned, owned, paid)) return;
    const before = { owned, paid };
    const r = buy(id, earned, owned, paid);
    owned = r.owned;
    paid = r.paid;
    await save(before);
    // Animation de chantier, puis la phrase de Couyaya.
    for (building = 1; building <= 6; building++) await new Promise((ok) => setTimeout(ok, 260));
    building = 0;
    const fresh = DECOS.filter((d) => d.stage === castleStage(owned)).length;
    message = fresh ? t('castle.unlocked', { n: fresh }) : '';
    setTimeout(() => void speak(t('pet.castle.up', { pet: BRAND }), undefined, young), 400);
  }
  async function getDeco(id: string) {
    if (!canBuy(id, earned, owned, paid)) return;
    const before = { owned, paid };
    const r = buy(id, earned, owned, paid);
    owned = r.owned;
    paid = r.paid;
    await save(before);
    tab = 'garden';
    void speak(t('pet.castle.deco', { pet: BRAND }), undefined, young);
  }
  async function addRoom() {
    const id = nextRoom(owned);
    if (!canBuy(id, earned, owned, paid)) return;
    const before = { owned, paid };
    const r = buy(id, earned, owned, paid);
    owned = r.owned;
    paid = r.paid;
    await save(before);
    tab = `room:${roomCount + 1}`;
  }
</script>

<p><a class="button" href="/enfant/{childId}">← {t('back')}</a></p>

{#if child}
  <h1>{t('castle.title', { pet })}</h1>
  <p class="tile score"><E t="⭐" /> {left}</p>
  <div class="row tabs">
    <button class:selected={tab === 'castle'} onclick={() => (tab = 'castle')}>🏰 {t('castle.castle')}</button>
    {#each roomKeys as k, r (k)}<button class:selected={tab === k} onclick={() => (tab = k)}>{r === 0 ? '🛋️' : ROOM_ICONS[(r - 1) % ROOM_ICONS.length]} {t('castle.room', { n: r + 1 })}</button>{/each}
    <button class:selected={tab === 'garden'} onclick={() => (tab = 'garden')}>🌳 {t('castle.garden')}</button>
  </div>
  {#if message}<p class="card tile"><strong>{message}</strong></p>{/if}

  {#if tab === 'castle'}
    <div class="card tile castle">
      <div class="view">
        {#if building}<img class="site" src="/castle/build-0{building}.webp" alt="" draggable="false" />
        {:else}<img src="/castle/castle-{stage}-{['cabin', 'stonehouse', 'tower', 'castle', 'palace'][stage - 1]}.webp" alt={t(`castle.stage.${stage}`)} draggable="false" />{/if}
      </div>
      <p><strong>{t(`castle.stage.${stage}`)}</strong> · {t('castle.step', { n: stage, max: CASTLE_STAGES })}</p>
      {#if nextCastle(owned)}
        <button class="primary" disabled={!canBuy(nextCastle(owned)!, earned, owned, paid) || !!building} onclick={upgrade}>🔨 {t('castle.upgrade')} · <E t="⭐" /> {CASTLE_PRICES[stage]}</button>
        <p class="small">{t('castle.next', { name: t(`castle.stage.${stage + 1}`) })}</p>
      {:else}<p>🎉 {t('castle.max')}</p>{/if}
    </div>
    <h2>{t('castle.decos')}</h2>
    <div class="grid">
      {#each DECOS as d (d.id)}
        {@const have = owned.includes(d.id)}
        <div class="card tile" class:locked={!have && d.stage > stage}>
          <img src="/castle/{d.img}.webp" alt="" width="72" height="72" loading="lazy" draggable="false" />
          <p><strong>{t(`castle.deco.${d.id}`)}</strong></p>
          {#if have}<span class="owned">✓ {t('shop.owned')}</span>
          {:else if d.stage > stage}<small>🔒 {t('castle.locked', { n: d.stage })}</small>
          {:else}<button disabled={!canBuy(d.id, earned, owned, paid)} onclick={() => getDeco(d.id)}><E t="⭐" /> {d.price}</button>{/if}
        </div>
      {/each}
    </div>
  {:else}
    {@const key = tab}
    {@const bg = key === 'garden' ? 'garden-base' : ROOM_IMGS[(Number(key.slice(5)) - 1) % ROOM_IMGS.length]}
    <p class="small">{t('castle.hint')}</p>
    <div class="scene" bind:this={box} style:background-image="url(/castle/{bg}.webp)" onpointermove={move} onpointerup={up} onpointercancel={up} role="application">
      {#each things(key) as th (th.id)}
        <button class="thing" class:dragging={drag?.id === th.id} style:left="{th.x}%" style:top="{th.y}%" style:width="{th.size}%" onpointerdown={(e) => down(e, th.id, key)} aria-label={t(decoOf(th.id) ? `castle.deco.${th.id}` : `shop.acc.${th.id}`)}>
          <img src={th.img} alt="" draggable="false" />
        </button>
      {/each}
    </div>
    {#if key === 'garden' && !decos.length}<p class="small">{t('castle.nodeco')}</p>{/if}
    {#if key.startsWith('room:') && Number(key.slice(5)) === roomCount}
      <p><button disabled={!canBuy(nextRoom(owned), earned, owned, paid)} onclick={addRoom}>🏠 {t('shop.addRoom')} · <E t="⭐" /> {roomPrice(nextRoom(owned))}</button></p>
    {/if}
  {/if}
{/if}

<style>
  .tabs { flex-wrap: wrap; gap: 0.4rem; }
  .castle .view { display: flex; justify-content: center; }
  .castle img { width: auto; max-width: 100%; max-height: 24rem; height: auto; }
  .castle img.site { width: min(60%, 20rem); }
  .scene { position: relative; width: min(100%, 52rem); aspect-ratio: 3 / 2; background-size: cover; border-radius: 1rem; touch-action: none; overflow: hidden; margin: 0 auto; }
  .thing { position: absolute; transform: translate(-50%, -100%); background: none; border: 0; box-shadow: none; padding: 0; cursor: grab; touch-action: none; }
  .thing img { width: 100%; height: auto; display: block; pointer-events: none; filter: drop-shadow(0 4px 4px #0004); }
  .thing.dragging { cursor: grabbing; z-index: 2; transform: translate(-50%, -105%) scale(1.08); }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(9rem, 1fr)); gap: 0.6rem; }
  .locked { opacity: 0.55; }
</style>
