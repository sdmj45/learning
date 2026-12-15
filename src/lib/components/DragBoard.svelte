<script lang="ts">
  /**
   * Glisser-déposer pour les questions « sort » (remettre dans l'ordre), « classify » (ranger dans des paniers)
   * et « match » (associer une à une). Marche au doigt, à la souris et au clavier : toucher une carte puis
   * toucher sa place revient au même que la glisser. La réponse est vérifiée par le serveur de règles, jamais ici.
   */
  import E from './E.svelte';
  import ShapeIcon from './ShapeIcon.svelte';

  interface Card {
    id: string;
    shape?: string;
    color?: string;
    apples?: number;
    label?: string;
    pic?: string;
    shadow?: boolean;
    tile?: { pic: string; cols: number; rows: number; index: number };
  }
  let {
    mode,
    cards,
    bins = [],
    onpick,
    onsay,
    feedback = null,
    disabled = false,
    young = false,
    tr
  }: {
    mode: 'sort' | 'classify' | 'match';
    cards: Card[];
    bins?: Card[];
    onpick: (answer: string) => void;
    /** Cours d'anglais : fait entendre le mot d'une carte ou d'une case dès qu'on la touche. */
    onsay?: (word: string) => void;
    feedback?: string | null;
    disabled?: boolean;
    young?: boolean;
    tr: (key: string) => string;
  } = $props();

  // Zones : une case par carte (ordre) ou un panier par choix. `tray` = la réserve de départ.
  const zones = $derived(mode === 'sort' ? cards.map((_, i) => ({ id: String(i) } as Card)) : bins);
  const single = $derived(mode !== 'classify');

  let placed = $state<Record<string, string>>({});
  let selected = $state<string>();
  let dragging = $state<string>();
  let dx = $state(0);
  let dy = $state(0);
  let hover = $state<string>();
  let moved = false;
  let origin = { x: 0, y: 0 };

  const inZone = (zone: string) => cards.filter((c) => placed[c.id] === zone);
  const loose = $derived(cards.filter((c) => !(c.id in placed)));
  const complete = $derived(cards.length > 0 && cards.every((c) => c.id in placed));

  function put(card: string, zone: string) {
    if (single) {
      // Une seule carte par case : l'occupant retourne dans la réserve.
      for (const other of inZone(zone)) if (other.id !== card) delete placed[other.id];
    }
    placed[card] = zone;
  }
  const back = (card: string) => delete placed[card];

  function zoneAt(x: number, y: number): string | undefined {
    for (const el of document.elementsFromPoint(x, y)) {
      const zone = (el as HTMLElement).dataset?.zone;
      if (zone) return zone;
    }
  }

  /** Le mot anglais associé à une carte (son propre mot, ou celui de la case de même numéro). */
  const wordOf = (id: string) => cards.find((c) => c.id === id)?.label ?? bins.find((b) => b.id === id)?.label;
  const say = (id: string) => {
    const w = wordOf(id);
    if (w && onsay) onsay(w);
  };

  function down(e: PointerEvent, id: string) {
    if (disabled) return;
    say(id);
    dragging = id;
    moved = false;
    origin = { x: e.clientX, y: e.clientY };
    dx = dy = 0;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }
  function move(e: PointerEvent) {
    if (!dragging) return;
    dx = e.clientX - origin.x;
    dy = e.clientY - origin.y;
    if (Math.hypot(dx, dy) > 8) moved = true;
    hover = moved ? zoneAt(e.clientX, e.clientY) : undefined;
  }
  function up(e: PointerEvent) {
    if (!dragging) return;
    const id = dragging;
    const zone = moved ? zoneAt(e.clientX, e.clientY) : undefined;
    dragging = hover = undefined;
    dx = dy = 0;
    if (moved) {
      selected = undefined;
      if (zone === 'tray') back(id);
      else if (zone) (say(zone), put(id, zone));
    } else {
      // Simple appui : on (dé)sélectionne la carte, puis un appui sur une case la y dépose.
      selected = selected === id ? undefined : id;
    }
  }
  function drop(zone: string) {
    if (disabled || !selected) return;
    if (zone !== 'tray') say(zone);
    if (zone === 'tray') back(selected);
    else put(selected, zone);
    selected = undefined;
  }

  const answer = () => (mode === 'sort' ? zones.map((z) => inZone(z.id)[0]?.id ?? '').join(',') : cards.map((c) => `${c.id}:${placed[c.id]}`).join(','));

  // Après une erreur, les cartes reviennent dans la réserve pour un nouvel essai.
  $effect(() => {
    if (feedback && feedback !== 'correct') {
      const timer = setTimeout(() => {
        placed = {};
        selected = undefined;
      }, 1100);
      return () => clearTimeout(timer);
    }
  });
</script>

{#snippet face(c: Card)}
  {#if c.tile}<span class="tile" class:ghost={c.shadow} style:--cols={c.tile.cols} style:--rows={c.tile.rows} style:--x={c.tile.index % c.tile.cols} style:--y={Math.floor(c.tile.index / c.tile.cols)}><span class="whole"><span class="glyph"><E t={c.tile.pic} /></span></span></span>
  {:else if c.shape}<span class="shape"><ShapeIcon shape={c.shape} color={c.color ?? '#9aa7b5'} /></span>
  {:else if c.apples}<span class="apples"><E t={'🍎'.repeat(c.apples)} /></span>
  {:else if c.pic}<span class="pic" class:shadow={c.shadow}><E t={c.pic} /></span>
  {:else}<span class="word">{c.label ? tr(c.label) : ''}</span>{/if}
{/snippet}

{#snippet piece(c: Card)}
  <button
    class="piece"
    class:selected={selected === c.id}
    class:dragging={dragging === c.id}
    style:transform={dragging === c.id ? `translate(${dx}px, ${dy}px)` : undefined}
    {disabled}
    aria-label={c.label ? tr(c.label) : (c.pic ?? c.shape ?? c.id)}
    aria-pressed={selected === c.id}
    onclick={(e) => e.stopPropagation()}
    onpointerdown={(e) => down(e, c.id)}
    onpointermove={move}
    onpointerup={up}
    onpointercancel={() => ((dragging = hover = undefined), (dx = dy = 0))}
    onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), (selected = selected === c.id ? undefined : c.id))}
  >
    {@render face(c)}
  </button>
{/snippet}

<div class="board" class:young class:wrong={!!feedback && feedback !== 'correct'}>
  <div class="zones" class:sort={mode === 'sort'} class:puzzle={!!bins[0]?.tile} style:--cols={bins[0]?.tile?.cols}>
    {#each zones as z, i (z.id)}
      <div class="zone" class:over={hover === z.id} class:target={!!selected} data-zone={z.id} role="button" aria-label={mode === 'sort' ? String(i + 1) : z.label ? tr(z.label) : (z.pic ?? z.shape ?? z.id)} onclick={() => drop(z.id)} onkeydown={(e) => e.key === 'Enter' && drop(z.id)} tabindex="-1">
        {#if mode === 'sort'}<span class="num">{i + 1}</span>{:else}<span class="head">{@render face(z)}</span>{/if}
        <div class="held">{#each inZone(z.id) as c (c.id)}{@render piece(c)}{/each}</div>
      </div>
    {/each}
  </div>

  <div class="tray" class:over={hover === 'tray'} data-zone="tray" role="button" aria-label="réserve" onclick={() => drop('tray')} onkeydown={(e) => e.key === 'Enter' && drop('tray')} tabindex="-1">
    {#each loose as c (c.id)}{@render piece(c)}{/each}
  </div>

  {#if complete}
    <button class="go primary pop" {disabled} onclick={() => onpick(answer())} aria-label="valider">✅</button>
  {/if}
</div>

<style>
  .board { display: grid; gap: 1.2rem; justify-items: center; width: 100%; }
  .zones { display: flex; flex-wrap: wrap; gap: 1rem; justify-content: center; }
  .zone { min-width: 7.5rem; min-height: 7.5rem; padding: 0.6rem; border: 5px dashed #9fc3ee; border-radius: 1.4rem; background: #f4f9ff; display: grid; justify-items: center; align-content: start; gap: 0.4rem; }
  .zone.target, .tray.over { border-color: #ffb199; }
  .zone.over { background: #fff1ea; border-color: #ff7a59; }
  .zones.puzzle { display: grid; grid-template-columns: repeat(var(--cols), auto); gap: 0.3rem; }
  .puzzle .zone { min-width: 0; min-height: 0; padding: 0.2rem; border-width: 3px; }
  .zones.sort .zone { min-width: 6.5rem; }
  .num { font: 700 1.1rem system-ui; color: #5b86b8; }
  .head { opacity: 0.9; }
  .head :global(svg) { width: 70px; height: 70px; }
  .held { display: grid; gap: 0.4rem; justify-items: center; }
  .tray { display: flex; flex-wrap: wrap; gap: 0.8rem; justify-content: center; min-height: 6.5rem; width: 100%; padding: 0.4rem; border-radius: 1.4rem; border: 3px dotted transparent; }
  .piece { touch-action: none; user-select: none; min-width: 5.5rem; min-height: 5.5rem; padding: 0.3rem 0.7rem; border-radius: 1.2rem; position: relative; font-size: 1.7rem; background: #fff; cursor: grab; }
  .piece.selected { outline: 5px solid #ff7a59; }
  .piece.dragging { z-index: 20; box-shadow: 0 12px 24px rgb(0 0 0 / 0.3); transition: none; cursor: grabbing; }
  .piece :global(svg) { width: 64px; height: 64px; }
  .tile { display: block; width: min(4rem, 12rem / var(--cols)); height: calc(min(4rem, 12rem / var(--cols)) * var(--cols) / var(--rows)); overflow: hidden; position: relative; border-radius: 0.5rem; }
  .young .tile { width: min(4.8rem, 12rem / var(--cols)); height: calc(min(4.8rem, 12rem / var(--cols)) * var(--cols) / var(--rows)); }
  .tile.ghost { opacity: 0.3; }
  .whole { position: absolute; width: calc(100% * var(--cols)); height: calc(100% * var(--rows)); left: calc(-100% * var(--x)); top: calc(-100% * var(--y)); }
  .whole { container-type: size; }
  .glyph { display: grid; place-items: center; width: 100%; height: 100%; font-size: 78cqmin; line-height: 1; }
  .whole :global(img) { width: 100%; height: 100%; object-fit: contain; }
  .pic { font-size: 3rem; }
  .pic.shadow { filter: brightness(0) opacity(0.55); }
  .apples { font-size: 1.6rem; max-width: 9rem; display: inline-block; }
  .word { font-weight: 700; }
  .young .piece { min-width: 7.5rem; min-height: 7.5rem; }
  .young .piece :global(svg) { width: 90px; height: 90px; }
  .young .pic { font-size: 4.2rem; }
  .young .zone { min-width: 9rem; min-height: 9rem; }
  .young .head :global(svg) { width: 90px; height: 90px; }
  .young .go { font-size: 3rem; padding: 0.4rem 2rem; }
  .go { font-size: 2rem; padding: 0.3rem 1.6rem; border-radius: 1.4rem; }
  .wrong .zone, .wrong .tray { animation: shake 0.4s; }
  @keyframes shake { 25% { transform: translateX(-6px); } 75% { transform: translateX(6px); } }
</style>
