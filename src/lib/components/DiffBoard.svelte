<script lang="ts">
  /** Jeu des différences : on touche ce qui change entre les deux images. Réponse : « done » quand toutes sont trouvées. */
  let {
    diff,
    onpick,
    disabled = false
  }: { diff: { a: string; b: string; width: number; height: number; spots: [number, number, number][] }; onpick: (answer: string) => void; disabled?: boolean } = $props();
  let found = $state<number[]>([]);
  let misses = $state(0);
  let shake = $state(false);
  // Après quelques essais ratés, la prochaine différence clignote pour aider.
  const hint = $derived(misses >= 3 ? diff.spots.findIndex((_, i) => !found.includes(i)) : -1);

  function tap(e: MouseEvent) {
    if (disabled) return;
    const box = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * diff.width;
    const y = ((e.clientY - box.top) / box.height) * diff.height;
    // Zone généreuse : de petits doigts touchent rarement le centre.
    const i = diff.spots.findIndex(([sx, sy, r], k) => !found.includes(k) && Math.hypot(x - sx, y - sy) <= r * 1.25 + 20);
    if (i >= 0) {
      found = [...found, i];
      misses = 0;
      if (found.length === diff.spots.length) setTimeout(() => onpick('done'), 700);
    } else {
      misses++;
      shake = true;
      setTimeout(() => (shake = false), 300);
    }
  }
  const ring = (s: [number, number, number]) => `left:${(s[0] / diff.width) * 100}%;top:${(s[1] / diff.height) * 100}%;width:${((s[2] * 2) / diff.width) * 100}%`;
</script>

<div class="diff" class:shake>
  <p class="stars" aria-live="polite">{#each diff.spots as _, i (i)}<span class:on={found.includes(i)}>{found.includes(i) ? '⭐' : '☆'}</span>{/each}</p>
  <div class="pair">
    {#each [diff.a, diff.b] as src, k (k)}
      <button class="img" onclick={tap} aria-label={k === 0 ? 'image 1' : 'image 2'}>
        <img {src} alt="" draggable="false" style:aspect-ratio="{diff.width} / {diff.height}" />
        {#each diff.spots as s, i (i)}
          {#if found.includes(i)}<span class="ring ok" style={ring(s)}></span>{:else if hint === i}<span class="ring hint" style={ring(s)}></span>{/if}
        {/each}
      </button>
    {/each}
  </div>
</div>

<style>
  .diff { display: grid; gap: 0.5rem; justify-items: center; width: min(96vw, 58rem); margin: 0 auto; }
  .stars { margin: 0; font-size: 2.2rem; letter-spacing: 0.3rem; }
  .pair { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.6rem; width: 100%; }
  .img { position: relative; width: min(100%, calc(36vh * 4 / 3), 28rem); padding: 0; border: 3px solid #fff; border-radius: 1rem; overflow: hidden; background: #fff; cursor: pointer; line-height: 0; }
  .img img { width: 100%; height: auto; display: block; }
  .ring { position: absolute; aspect-ratio: 1; transform: translate(-50%, -50%); border-radius: 50%; border: 5px solid #4f9d69; pointer-events: none; }
  .ring.hint { border-color: #ff7a59; animation: blink 0.8s infinite; }
  .shake { animation: shake 0.3s; }
  @keyframes blink { 50% { opacity: 0.2; } }
  @keyframes shake { 25% { transform: translateX(-6px); } 75% { transform: translateX(6px); } }
  @media (prefers-reduced-motion: reduce) { .ring.hint, .shake { animation: none; } }
</style>
