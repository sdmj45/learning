<script lang="ts">
  import ShapeIcon from './ShapeIcon.svelte';

  interface Item {
    id: string;
    shape?: string;
    color?: string;
  }
  let { target, choices, onpick, disabled = false }: { target: Item; choices: Item[]; onpick: (id: string) => void; disabled?: boolean } = $props();

  let dragging = $state<string>();
  let dx = $state(0);
  let dy = $state(0);
  let over = $state(false);
  let slot: HTMLElement;
  let origin = { x: 0, y: 0 };

  function inSlot(x: number, y: number) {
    const r = slot.getBoundingClientRect();
    return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  }

  function down(e: PointerEvent, id: string) {
    if (disabled) return;
    dragging = id;
    origin = { x: e.clientX, y: e.clientY };
    dx = dy = 0;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }
  function move(e: PointerEvent) {
    if (!dragging) return;
    dx = e.clientX - origin.x;
    dy = e.clientY - origin.y;
    over = inSlot(e.clientX, e.clientY);
  }
  function up(e: PointerEvent) {
    if (!dragging) return;
    const id = dragging;
    const dropped = inSlot(e.clientX, e.clientY);
    // Un simple appui (sans glisser) vaut aussi réponse : utile avec un doigt hésitant ou au clavier.
    const tapped = Math.hypot(dx, dy) < 8;
    dragging = undefined;
    over = false;
    dx = dy = 0;
    if (dropped || tapped) onpick(id);
  }
</script>

<div class="drag">
  <div class="slot" class:over bind:this={slot} aria-label="cible">
    <ShapeIcon shape={target.shape!} color={target.color!} />
  </div>
  <div class="row">
    {#each choices as c (c.id)}
      <button
        class="piece"
        class:dragging={dragging === c.id}
        style:transform={dragging === c.id ? `translate(${dx}px, ${dy}px)` : undefined}
        {disabled}
        aria-label={c.shape}
        onpointerdown={(e) => down(e, c.id)}
        onpointermove={move}
        onpointerup={up}
        onpointercancel={() => ((dragging = undefined), (over = false))}
        onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && onpick(c.id)}
      >
        <ShapeIcon shape={c.shape!} color={c.color!} />
      </button>
    {/each}
  </div>
</div>

<style>
  .drag { display: grid; gap: 1.5rem; justify-items: center; }
  .slot { border: 6px dashed #9fc3ee; border-radius: 1.5rem; padding: 1rem; background: #f4f9ff; opacity: 0.9; }
  .slot.over { background: #fff1ea; border-color: #ff7a59; }
  .slot :global(svg) { opacity: 0.35; width: 170px; height: 170px; }
  .piece { touch-action: none; user-select: none; min-width: 9rem; min-height: 9rem; border-radius: 1.5rem; position: relative; }
  .piece.dragging { z-index: 10; box-shadow: 0 12px 24px rgb(0 0 0 / 0.3); transition: none; }
  .piece :global(svg) { width: 120px; height: 120px; }
</style>
