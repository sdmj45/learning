<script lang="ts">
  /**
   * Animation Lottie jouée à la demande : le lecteur léger (lottie-web, SVG) et le fichier ne sont téléchargés
   * qu'au premier déclenchement, jamais si les animations sont réduites ou si l'appareil est lent.
   */
  import { onMount } from 'svelte';
  let { name, size = 200, loop = false, calm = false, ondone }: { name: string; size?: number; loop?: boolean; calm?: boolean; ondone?: () => void } = $props();
  let box = $state<HTMLDivElement>();

  onMount(() => {
    const off = calm || matchMedia('(prefers-reduced-motion: reduce)').matches || sessionStorage.getItem('learnnest-3d-off');
    if (off) return;
    let dead = false;
    let anim: { destroy(): void; addEventListener(name: string, cb: () => void): void } | undefined;
    (async () => {
      try {
        const [{ default: lottie }, data] = await Promise.all([import('lottie-web/build/player/lottie_light'), fetch(`/anim/${name}.json`).then((r) => r.json())]);
        if (dead || !box) return;
        anim = lottie.loadAnimation({ container: box, renderer: 'svg', loop, autoplay: true, animationData: data });
        anim.addEventListener('complete', () => ondone?.());
      } catch {
        /* hors connexion ou fichier absent : pas d'animation, rien d'autre ne change */
      }
    })();
    return () => {
      dead = true;
      anim?.destroy();
    };
  });
</script>

<div class="lottie" bind:this={box} style:width="{size}px" style:height="{size}px" aria-hidden="true"></div>

<style>
  .lottie { pointer-events: none; }
</style>
