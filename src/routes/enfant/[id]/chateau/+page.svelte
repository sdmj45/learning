<script lang="ts">
  import E from '$lib/components/E.svelte';
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import { childAttempts, db, type Child } from '$lib/db';
  import { t } from '$lib/i18n';
  import { BRAND, petName } from '$lib/pet';
  import { speak } from '$lib/speech';
  import { childRewards } from '$lib/stars';
  import { BUILD_COUNT, BUILD_STEPS, CABIN_STEP, CATALOG, DECOS, ROOM_ICONS, buy, balance, canBuy, castleStage, castleStep, activeCastle, activeStep, castlesBuilt, castleTheme, decoOf, FURNS, ROOM_NAMES, furnOf, roomDone, nextCastle, nextRoom, roomPrice, roomsOf, buildStep } from '../../../../engine/shop';

  type Pos = { id: string; x: number; y: number };
  const childId = page.params.id!;
  const ROOM_IMGS = ['room-hall', 'room-bedroom', 'room-kitchen', 'room-library', 'room-throne'];
  let child = $state<Child>();
  let earned = $state(0);
  let owned = $state<string[]>([]);
  let paid = $state<Record<string, number>>({});
  let layout = $state<Record<string, Pos[]>>({});
  let tab = $state<string>('castle');
  /** Dernier achat (pour l'animation) : « step », « deco » ou « room ». */
  let burst = $state<{ kind: string; id: string } | undefined>();
  let message = $state('');
  let panorama = $state<HTMLElement>();
  let box = $state<HTMLElement>();
  let drag = $state<{ id: string; key: string } | undefined>();
  const young = $derived(!!child && new Date().getFullYear() - child.birthYear < 7);
  const pet = $derived(petName(child));
  const left = $derived(balance(earned, owned, paid));
  const stage = $derived(castleStage(owned));
  const step = $derived(activeStep(owned));
  const castleNo = $derived(activeCastle(owned));
  const built = $derived(castlesBuilt(owned));
  const theme = $derived(castleTheme(castleNo));
  const nextId = $derived(nextCastle(owned));
  const nextStep = $derived(nextId ? buildStep(nextId) : undefined);
  const missing = $derived(nextStep ? Math.max(0, nextStep.price - left) : 0);
  const houseUp = $derived(step >= 1);
  const cabinUp = $derived(castleStep(owned) >= CABIN_STEP);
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

  /** Nom de la salle (cinq premières : image vide puis meublée) ; au-delà, anciennes images. */
  const roomName = (key: string) => (key.startsWith('room:') ? ROOM_NAMES[Number(key.slice(5)) - 1] : undefined);
  /** Objets d'une pièce : ceux qu'on a déplacés, puis ceux qui n'ont pas encore de place (rangés par défaut). */
  function things(key: string): { id: string; img: string; x: number; y: number; size: number }[] {
    const placedElsewhere = new Set(Object.values(layout).flat().map((p) => p.id));
    const mine = (layout[key] ?? []).map((p) => ({ ...p }));
    const fresh =
      key === 'garden'
        ? decos.filter((d) => !placedElsewhere.has(d.id)).map((d) => d.id)
        : furniture.filter((f, i) => `room:${(i % roomCount) + 1}` === key && !placedElsewhere.has(f.id)).map((f) => f.id);
    const room = roomName(key);
    const layers = room && !roomDone(room, owned) ? FURNS.filter((f) => f.room === room && owned.includes(f.id)).map((f) => ({ id: f.id, x: f.x, y: f.y })) : [];
    const mineKept = mine.filter((p) => !furnOf(p.id) || (room && !roomDone(room, owned)));
    const all = [...mineKept, ...layers.filter((l) => !mine.some((m) => m.id === l.id)), ...fresh.map((id, i) => ({ id, x: 14 + (i % 4) * 22, y: 58 + Math.floor(i / 4) * 20 }))];
    return all.flatMap((p) => {
      const d = decoOf(p.id);
      const f = CATALOG.find((c) => c.id === p.id);
      const fu = furnOf(p.id);
      if (fu) return [{ ...p, img: `/castle/${fu.img}.webp`, size: fu.size }];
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

  /** Montre le résultat de l'achat : défile vers l'image, animation et phrase de Couyaya. */
  function celebrate(kind: string, id: string, text: string, voice: string) {
    message = text;
    burst = { kind, id };
    panorama?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(() => (burst = burst?.id === id ? undefined : burst), 3200);
    setTimeout(() => void speak(t(voice, { pet: BRAND }), undefined, young), 400);
  }
  async function upgrade() {
    const id = nextId;
    if (!id || !canBuy(id, earned, owned, paid)) return;
    const before = { owned, paid };
    const r = buy(id, earned, owned, paid);
    owned = r.owned;
    paid = r.paid;
    tab = 'castle';
    await save(before);
    const n = activeStep(owned);
    if (castlesBuilt(owned) > built) {
      celebrate('step', id, t('castle.finished', { n: built + 1, next: built + 2 }), 'pet.castle.up');
      return;
    }
    const fresh = DECOS.filter((d) => d.stage === castleStage(owned)).length;
    celebrate('step', id, n === CABIN_STEP ? t('castle.cabinReady') : n > CABIN_STEP && fresh ? `${t('castle.built', { name: t(`castle.step.${n}`) })} ${t('castle.unlocked', { n: fresh })}` : t('castle.built', { name: t(`castle.step.${n}`) }), 'pet.castle.up');
  }
  async function getDeco(id: string) {
    if (!canBuy(id, earned, owned, paid)) return;
    const before = { owned, paid };
    const r = buy(id, earned, owned, paid);
    owned = r.owned;
    paid = r.paid;
    tab = 'castle';
    await save(before);
    celebrate('deco', id, t('castle.bought', { name: t(`castle.deco.${id}`) }), 'pet.castle.deco');
  }
  async function getFurn(id: string) {
    const f = furnOf(id);
    if (!f || !canBuy(id, earned, owned, paid)) return;
    const before = { owned, paid };
    const r = buy(id, earned, owned, paid);
    owned = r.owned;
    paid = r.paid;
    await save(before);
    const done = roomDone(f.room, owned);
    burst = { kind: done ? 'roomdone' : 'furn', id };
    message = done ? t('castle.roomDone') : t('castle.furnBought', { name: t(`castle.deco.${id}`) });
    setTimeout(() => (burst = burst?.id === id ? undefined : burst), 3200);
    setTimeout(() => void speak(t('pet.castle.deco', { pet: BRAND }), undefined, young), 400);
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
    message = t('castle.roomAdded');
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
      <div class="panorama" class:wide={houseUp} bind:this={panorama}>
        <img class="bg" style:filter={theme.filter} src={houseUp ? `/castle/${BUILD_STEPS[step - 1].img}.webp` : '/castle/garden-base.webp'} alt="" draggable="false" />
        {#if houseUp}{#key step}<span class="flash" aria-hidden="true"></span>{/key}{/if}
        {#if step === 0}<span class="sign" aria-hidden="true">🪧</span>{/if}
        {#if cabinUp && castleNo === 1}
          {#each things('garden') as th (th.id)}
            <img class="deco" class:pop={burst?.id === th.id} src={th.img} alt="" draggable="false" style:left="{th.x}%" style:top="{th.y}%" style:width="{th.size}%" />
          {/each}
        {/if}
        {#if burst}<span class="boom" aria-hidden="true">✨🎉✨</span>{/if}
      </div>
      {#if castleNo > 1}<p class="small"><strong>{t('castle.no', { n: castleNo })} · {t(theme.key)}</strong></p>{/if}
      <h2>{step === 0 ? t('castle.step.0') : t(`castle.step.${step}`)}</h2>
      <p class="small">{t('castle.step', { n: step, max: BUILD_COUNT })} · {t('castle.summary', { rooms: roomCount, decos: decos.length })}</p>
      {#if nextStep}
        <div class="next">
          <img class="peek" src="/castle/{nextStep.img}.webp" alt="" draggable="false" />
          <div>
            <p><strong>{t('castle.nextIs', { name: t(`castle.step.${step + 1}`) })}</strong></p>
            <progress max={nextStep.price} value={Math.min(left, nextStep.price)} aria-label={t('castle.progress')}></progress>
            <p class="small"><E t="⭐" /> {Math.min(left, nextStep.price)} / {nextStep.price}{missing ? ` · ${t('castle.missing', { n: missing })}` : ` · ${t('castle.ready')}`}</p>
            <button class="primary" disabled={missing > 0} onclick={upgrade}>🔨 {t(`castle.do.${step + 1}`)} · <E t="⭐" /> {nextStep.price}</button>
          </div>
        </div>
      {:else}<p>🎉 {t('castle.max')}</p>{/if}
    </div>
    {#if built > 0}
      <div class="card tile kingdom">
        <h2>👑 {t('castle.kingdom', { n: built })}</h2>
        <div class="row">
          {#each Array.from({ length: built }, (_, i) => i + 1) as c (c)}
            <figure><img src="/castle/castle-5-palace.webp" style:filter={castleTheme(c).filter} alt="" draggable="false" /><figcaption class="small">{t('castle.no', { n: c })} · {t(castleTheme(c).key)}</figcaption></figure>
          {/each}
        </div>
        <p class="small">{t('castle.endless')}</p>
      </div>
    {/if}
    <h2>{t('castle.decos')}</h2>
    {#if !cabinUp}<p class="small">🔒 {t('castle.houseFirst')}</p>{/if}
    <div class="grid">
      {#each DECOS as d (d.id)}
        {@const have = owned.includes(d.id)}
        <div class="card tile" class:locked={!have && (d.stage > stage || !cabinUp)}>
          <img src="/castle/{d.img}.webp" alt="" width="72" height="72" loading="lazy" draggable="false" />
          <p><strong>{t(`castle.deco.${d.id}`)}</strong></p>
          {#if have}<span class="owned">✓ {t('shop.owned')}</span>
          {:else if !cabinUp}<small>🔒 {t('castle.houseFirst')}</small>
          {:else if d.stage > stage}<small>🔒 {t('castle.locked', { n: d.stage })}</small>
          {:else}<button disabled={!canBuy(d.id, earned, owned, paid)} onclick={() => getDeco(d.id)}><E t="⭐" /> {d.price}</button>
            {#if left < d.price}<small>{t('castle.missing', { n: d.price - left })}</small>{/if}{/if}
        </div>
      {/each}
    </div>
    {#if cabinUp}<p class="small">{t('castle.moveHint')}</p>{/if}
  {:else}
    {@const key = tab}
    {#if !cabinUp}
      <p class="card tile">🔒 {t('castle.houseFirst')}</p>
    {:else}
    {@const rn = roomName(key)}
    {@const bg = key === 'garden' ? 'garden-base' : rn ? `room-${rn}-${roomDone(rn, owned) ? 'furnished' : 'empty'}` : ROOM_IMGS[(Number(key.slice(5)) - 1) % ROOM_IMGS.length]}
    <p class="small">{t('castle.hint')}</p>
    <div class="scene" bind:this={box} style:background-image="url(/castle/{bg}.webp)" style:aspect-ratio={rn ? '4 / 3' : undefined} onpointermove={move} onpointerup={up} onpointercancel={up} role="application">
      {#each things(key) as th (th.id)}
        <button class="thing" class:pop={burst?.id === th.id} class:dragging={drag?.id === th.id} style:left="{th.x}%" style:top="{th.y}%" style:width="{th.size}%" onpointerdown={(e) => down(e, th.id, key)} aria-label={t(decoOf(th.id) || furnOf(th.id) ? `castle.deco.${th.id}` : `shop.acc.${th.id}`)}>
          <img src={th.img} alt="" draggable="false" />
        </button>
      {/each}
      {#if burst && (burst.kind === 'furn' || burst.kind === 'roomdone') && rn}<span class="flash" aria-hidden="true"></span>{/if}
      {#if burst?.kind === 'roomdone'}<span class="boom" aria-hidden="true">✨🎉✨</span>{/if}
    </div>
    {#if rn}
      <div class="grid furn">
        {#each FURNS.filter((f) => f.room === rn) as f (f.id)}
          {@const have = owned.includes(f.id)}
          <div class="card tile">
            <img src="/castle/{f.img}.webp" alt="" width="72" height="72" loading="lazy" draggable="false" />
            <p><strong>{t(`castle.deco.${f.id}`)}</strong></p>
            {#if have}<span class="owned">✓ {t('shop.owned')}</span>
            {:else}<button disabled={!canBuy(f.id, earned, owned, paid)} onclick={() => getFurn(f.id)}><E t="⭐" /> {f.price}</button>
              {#if left < f.price}<small>{t('castle.missing', { n: f.price - left })}</small>{/if}{/if}
          </div>
        {/each}
      </div>
      {#if roomDone(rn, owned)}<p class="small">🎉 {t('castle.roomDoneHint')}</p>{/if}
    {/if}
    {#if key === 'garden' && !decos.length}<p class="small">{t('castle.nodeco')}</p>{/if}
    {#if key.startsWith('room:') && Number(key.slice(5)) === roomCount}
      <p><button disabled={!canBuy(nextRoom(owned), earned, owned, paid)} onclick={addRoom}>🏠 {t('shop.addRoom')} · <E t="⭐" /> {roomPrice(nextRoom(owned))}</button>
        {#if left < roomPrice(nextRoom(owned))}<small> {t('castle.missing', { n: roomPrice(nextRoom(owned)) - left })}</small>{/if}</p>
    {/if}
    {/if}
  {/if}
{/if}

<style>
  .tabs { flex-wrap: wrap; gap: 0.4rem; }
  .panorama { position: relative; width: min(100%, 44rem); aspect-ratio: 3 / 2; margin: 0 auto; border-radius: 1rem; overflow: hidden; background: #f9e8e0; }
  .panorama .bg { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .panorama .deco { position: absolute; transform: translate(-50%, -100%); height: auto; filter: drop-shadow(0 4px 4px #0004); }
  .panorama .sign { position: absolute; left: 50%; top: 45%; transform: translate(-50%, -50%); font-size: clamp(2.5rem, 12vw, 5rem); filter: drop-shadow(0 4px 4px #0004); }
  .panorama .boom { position: absolute; left: 50%; top: 30%; transform: translateX(-50%); font-size: clamp(2rem, 9vw, 4rem); animation: boom 3s ease-out forwards; pointer-events: none; }
  .panorama .flash { position: absolute; inset: 0; background: radial-gradient(circle, #fff9 0%, #fff0 65%); animation: flash 1.2s ease-out forwards; pointer-events: none; }
  .pop { animation: pop 0.9s cubic-bezier(0.3, 1.6, 0.5, 1); }
  @keyframes pop { 0% { transform: translateX(-50%) scale(0.4); opacity: 0; } 60% { transform: translateX(-50%) scale(1.12); opacity: 1; } 100% { transform: translateX(-50%) scale(1); } }
  .panorama .deco.pop { animation: popdeco 0.9s cubic-bezier(0.3, 1.6, 0.5, 1); }
  @keyframes popdeco { 0% { transform: translate(-50%, -100%) scale(0.3); opacity: 0; } 60% { transform: translate(-50%, -100%) scale(1.25); opacity: 1; } 100% { transform: translate(-50%, -100%) scale(1); } }
  @keyframes boom { 0% { opacity: 0; transform: translateX(-50%) scale(0.5); } 20% { opacity: 1; transform: translateX(-50%) scale(1.2); } 100% { opacity: 0; transform: translateX(-50%) translateY(-1.5rem) scale(1); } }
  @keyframes flash { from { opacity: 1; } to { opacity: 0; } }
  .next { display: flex; gap: 1rem; align-items: center; justify-content: center; flex-wrap: wrap; text-align: left; }
  .next .peek { width: 9rem; height: auto; max-height: 7rem; object-fit: contain; opacity: 0.9; border-radius: 0.5rem; }
  .next progress { width: min(18rem, 100%); height: 1.1rem; accent-color: #ff8a2e; }
  .scene { position: relative; width: min(100%, 52rem); aspect-ratio: 3 / 2; background-size: cover; border-radius: 1rem; touch-action: none; overflow: hidden; margin: 0 auto; }
  .thing { position: absolute; transform: translate(-50%, -100%); background: none; border: 0; box-shadow: none; padding: 0; cursor: grab; touch-action: none; }
  .thing img { width: 100%; height: auto; display: block; pointer-events: none; filter: drop-shadow(0 4px 4px #0004); }
  .thing.pop { animation: popthing 0.9s cubic-bezier(0.3, 1.6, 0.5, 1); }
  @keyframes popthing { 0% { transform: translate(-50%, -100%) scale(0.3); opacity: 0; } 60% { transform: translate(-50%, -100%) scale(1.25); opacity: 1; } 100% { transform: translate(-50%, -100%) scale(1); } }
  .scene .flash { position: absolute; inset: 0; background: radial-gradient(circle, #fff9 0%, #fff0 65%); animation: flash 1.2s ease-out forwards; pointer-events: none; }
  .scene .boom { position: absolute; left: 50%; top: 30%; transform: translateX(-50%); font-size: clamp(2rem, 9vw, 4rem); animation: boom 3s ease-out forwards; pointer-events: none; }
  .thing.dragging { cursor: grabbing; z-index: 2; transform: translate(-50%, -105%) scale(1.08); }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(9rem, 1fr)); gap: 0.6rem; }
  .locked { opacity: 0.55; }
  .kingdom figure { margin: 0; text-align: center; }
  .kingdom img { width: 8rem; height: auto; border-radius: 0.6rem; background: #f9e8e0; }
</style>
