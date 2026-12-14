<script lang="ts">
  /** La mascotte en 3D ; absente si les animations sont réduites ou l'appareil trop lent. */
  const SLOW = 'learnnest-3d-off';
  let canvas = $state<HTMLCanvasElement>();
  let off = $state(false);
  let duck: { jump(): void; dispose(): void } | undefined;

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
        });
      })
      .catch(() => (off = true));
    return () => {
      gone = true;
      duck?.dispose();
      duck = undefined;
    };
  });
</script>

{#if !off}
  <canvas bind:this={canvas} aria-hidden="true" onpointerdown={() => duck?.jump()}></canvas>
{/if}

<style>
  canvas { display: block; width: 100%; height: clamp(11rem, 30vh, 18rem); cursor: pointer; }
</style>
