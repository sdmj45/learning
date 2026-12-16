<script lang="ts">
  /**
   * Labyrinthe : on trace le chemin du doigt (ou on touche les cases une à une) de la case de départ à la sortie.
   * Revenir sur la case précédente efface un pas. À l'arrivée, le chemin est envoyé ; le serveur de règles le juge.
   */
  import E from './E.svelte';

  let {
    maze,
    onpick,
    feedback = null,
    disabled = false,
    young = false
  }: {
    maze: { cols: number; rows: number; open: number[]; icons?: [string, string]; bg?: string };
    onpick: (answer: string) => void;
    feedback?: string | null;
    disabled?: boolean;
    young?: boolean;
  } = $props();

  const goal = $derived(maze.cols * maze.rows - 1);
  let path = $state<number[]>([0]);
  let drawing = false;

  const near = (a: number, b: number) =>
    (b === a + 1 && a % maze.cols < maze.cols - 1 && !!(maze.open[a] & 1)) ||
    (b === a - 1 && a % maze.cols > 0 && !!(maze.open[b] & 1)) ||
    (b === a + maze.cols && !!(maze.open[a] & 2)) ||
    (b === a - maze.cols && !!(maze.open[b] & 2));

  function visit(cell: number) {
    if (disabled || path[path.length - 1] === goal) return;
    const last = path[path.length - 1];
    if (cell === last) return;
    if (path.length > 1 && cell === path[path.length - 2]) path = path.slice(0, -1);
    else if (near(last, cell) && !path.includes(cell)) {
      path = [...path, cell];
      if (cell === goal) onpick(path.join(','));
    }
  }
  const cellAt = (x: number, y: number) => {
    const el = document.elementFromPoint(x, y) as HTMLElement | null;
    const n = el?.closest<HTMLElement>('[data-cell]')?.dataset.cell;
    return n === undefined ? undefined : Number(n);
  };

  // Après une erreur, on repart du début.
  $effect(() => {
    if (feedback && feedback !== 'correct') {
      const timer = setTimeout(() => (path = [0]), 1100);
      return () => clearTimeout(timer);
    }
  });
</script>

<div
  class="maze"
  class:young
  class:themed={!!maze.bg}
  style:background-image={maze.bg ? `url(${maze.bg})` : undefined}
  style:grid-template-columns="repeat({maze.cols}, 1fr)"
  role="application"
  aria-label="labyrinthe"
  onpointerdown={(e) => {
    drawing = true;
    const c = cellAt(e.clientX, e.clientY);
    if (c !== undefined) visit(c);
  }}
  onpointermove={(e) => {
    if (!drawing) return;
    const c = cellAt(e.clientX, e.clientY);
    if (c !== undefined) visit(c);
  }}
  onpointerup={() => (drawing = false)}
  onpointercancel={() => (drawing = false)}
>
  {#each maze.open as _, i (i)}
    {@const x = i % maze.cols}
    {@const y = Math.floor(i / maze.cols)}
    <div
      class="cell"
      class:on={path.includes(i)}
      class:head={path[path.length - 1] === i}
      data-cell={i}
      style:border-right-width={x === maze.cols - 1 || !(maze.open[i] & 1) ? '6px' : '0'}
      style:border-bottom-width={y === maze.rows - 1 || !(maze.open[i] & 2) ? '6px' : '0'}
      style:border-left-width={x === 0 || !(maze.open[i - 1] & 1) ? '6px' : '0'}
      style:border-top-width={y === 0 || !(maze.open[i - maze.cols] & 2) ? '6px' : '0'}
    >
      {#if i === path[path.length - 1] && i !== goal}<E t={maze.icons?.[0] ?? '🐭'} />{:else if i === 0}<E t="🏁" />{:else if i === goal}<E t={maze.icons?.[1] ?? '🧀'} />{/if}
    </div>
  {/each}
</div>

<style>
  .maze { display: grid; width: min(86vw, 24rem); aspect-ratio: 1; touch-action: none; user-select: none; background: #fff; border-radius: 1rem; padding: 0.3rem; margin: 0 auto; }
  .themed { background-size: cover; background-position: center; }
  .themed .cell { background: rgb(255 255 255 / 0.5); }
  .themed .cell.on { background: rgb(255 214 90 / 0.75); }
  .themed .cell.head { background: rgb(255 190 60 / 0.9); }
  .cell :global(img.game) { width: 3.2rem; height: 3.2rem; }
  .young { width: min(86vw, 28rem); }
  .cell { border: 0 solid #6b4f3a; display: grid; place-items: center; font-size: 1.8rem; background: #fffdf5; }
  .cell.on { background: #ffe58a; }
  .cell.head { background: #ffc94d; }
  .cell :global(img) { width: 2.4rem; height: 2.4rem; }
</style>
