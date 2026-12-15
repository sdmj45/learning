<script lang="ts">
  import { onMount } from 'svelte';

  /** Des étoiles partent du milieu de l'écran et vont se ranger dans le score. */
  let { to = '.score' }: { to?: string } = $props();
  let box = $state<HTMLDivElement>();

  onMount(() => {
    const target = document.querySelector(to)?.getBoundingClientRect();
    if (!target || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const x = target.left + target.width / 2 - innerWidth / 2;
    const y = target.top + target.height / 2 - innerHeight / 2;
    [...(box?.children ?? [])].forEach((star, i) => {
      const side = (i - 3) * 45;
      star.animate(
        [
          { transform: 'translate(0, 0) scale(0.2) rotate(0deg)', opacity: 0 },
          { transform: `translate(${side}px, ${-60 - Math.abs(side) / 3}px) scale(1.5) rotate(180deg)`, opacity: 1, offset: 0.35 },
          { transform: `translate(${x}px, ${y}px) scale(0.5) rotate(540deg)`, opacity: 1 }
        ],
        { duration: 1000, delay: i * 70, easing: 'ease-in-out', fill: 'both' }
      ).onfinish = () => (star as HTMLElement).remove();
    });
  });
</script>

<div class="noprint" bind:this={box} aria-hidden="true">
  {#each { length: 7 } as _, i (i)}<img src="/clay/icon-star.webp" alt="" />{/each}
</div>

<style>
  div { position: fixed; inset: 0; pointer-events: none; z-index: 30; }
  img { position: absolute; left: calc(50% - 1.5rem); top: calc(50% - 1.5rem); width: 3rem; height: 3rem; opacity: 0; }
</style>
