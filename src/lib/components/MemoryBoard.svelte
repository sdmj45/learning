<script lang="ts">
  /** Jeu de mémoire : on retourne deux cartes à la fois ; les paires identiques restent visibles. Réponse : « done » quand tout est trouvé. */
  let { cards, back, onpick, disabled = false, young = false }: { cards: string[]; back: string; onpick: (answer: string) => void; disabled?: boolean; young?: boolean } = $props();
  let open = $state<number[]>([]);
  let found = $state<number[]>([]);
  let busy = false;
  const cols = $derived(cards.length <= 6 ? 3 : 4);

  function flip(i: number) {
    if (disabled || busy || open.includes(i) || found.includes(i)) return;
    open = [...open, i];
    if (open.length < 2) return;
    busy = true;
    const [a, b] = open;
    setTimeout(() => {
      if (cards[a] === cards[b]) {
        found = [...found, a, b];
        if (found.length === cards.length) setTimeout(() => onpick('done'), 500);
      }
      open = [];
      busy = false;
    }, cards[a] === cards[b] ? 500 : 1000);
  }
</script>

<div class="memory" class:young style:--cols={cols} role="group" aria-label="memory">
  {#each cards as card, i (i)}
    {@const up = open.includes(i) || found.includes(i)}
    <button class="card" class:up class:found={found.includes(i)} onclick={() => flip(i)} aria-label={up ? card : 'carte'} aria-pressed={up}>
      <span class="face back"><img src={back} alt="" draggable="false" /></span>
      <span class="face front"><img src={card} alt="" draggable="false" /></span>
    </button>
  {/each}
</div>

<style>
  .memory { display: grid; grid-template-columns: repeat(var(--cols), 1fr); gap: 0.6rem; width: min(94vw, calc(var(--cols) * 6.5rem), 52vh); margin: 0 auto; }
  .young { width: min(94vw, calc(var(--cols) * 8rem), 60vh); }
  .card { position: relative; aspect-ratio: 1; padding: 0; border: 0; background: none; perspective: 600px; cursor: pointer; }
  .face { position: absolute; inset: 0; display: grid; place-items: center; border-radius: 1rem; backface-visibility: hidden; transition: transform 0.4s; background: #fff; box-shadow: 0 3px 0 rgb(0 0 0 / 0.12); }
  .face img { width: 92%; height: 92%; object-fit: contain; }
  .back { transform: rotateY(0deg); background: #bfeaf0; }
  .front { transform: rotateY(180deg); }
  .up .back { transform: rotateY(-180deg); }
  .up .front { transform: rotateY(0deg); }
  .found .front { background: #eaf9ee; box-shadow: 0 0 0 4px #4f9d69; }
  @media (prefers-reduced-motion: reduce) { .face { transition: none; } }
</style>
