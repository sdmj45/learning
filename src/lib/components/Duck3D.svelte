<script lang="ts">
  /** La mascotte en 3D ; absente si les animations sont réduites ou l'appareil trop lent. */
  let { level, height = 'clamp(12rem, 28vh, 19rem)', fallback }: { level?: number; height?: string; fallback?: import('svelte').Snippet } = $props();
  const SLOW = 'learnnest-3d-off';
  let canvas = $state<HTMLCanvasElement>();
  let off = $state(false);
  let duck: { jump(): void; dispose(): void } | undefined;
  export function jump() {
    duck?.jump();
  }

  $effect(() => {
    const target = canvas;
    if (!target) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || sessionStorage.getItem(SLOW)) {
      off = true;
      return;
    }
    let gone = false;
    void import('$lib/duck3d')
      .then(({ createDuck }) => {
        if (gone) return;
        duck = createDuck(target, () => {
          sessionStorage.setItem(SLOW, '1');
          off = true;
        }, level);
      })
      .catch(() => (off = true));
    return () => {
      gone = true;
      duck?.dispose();
      duck = undefined;
    };
  });
</script>

{#if off}
  {@render fallback?.()}
{:else}
  <canvas bind:this={canvas} style:height aria-hidden="true" onpointerdown={() => duck?.jump()}></canvas>
{/if}

<style>
  canvas { display: block; width: 100%; cursor: pointer; }
</style>
