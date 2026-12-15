<script lang="ts">
  import E from './E.svelte';
  /** Le prénom en lettres colorées qui sautillent, sur un ruban. */
  let { name, girl = false, size = 2.4 }: { name: string; girl?: boolean; size?: number } = $props();
  const COLOURS = ['#ff5a8a', '#ff9f1c', '#1fb58f', '#3f8cff', '#9b5de5'];
</script>

<span class="tag" style="font-size:{size}rem" aria-label={name}>
  <span aria-hidden="true"><E t={girl ? '🌸' : '🚀'} /></span>
  <span class="letters" aria-hidden="true">
    {#each [...name] as letter, i (i)}<b style="color:{COLOURS[i % COLOURS.length]}; animation-delay:{i * 0.12}s">{letter === ' ' ? ' ' : letter}</b>{/each}
  </span>
  <span aria-hidden="true"><E t="⭐" /></span>
</span>

<style>
  .tag { display: inline-flex; align-items: center; gap: 0.4em; max-width: 100%; padding: 0.15em 0.7em; border-radius: 999px; background: #fff; border: 5px solid #ffd23f; border-image: none; box-shadow: 0 6px 0 #e9a800, 0 10px 18px rgb(43 42 76 / 0.2); }
  .letters { display: inline-flex; flex-wrap: wrap; }
  b { display: inline-block; color: var(--navy, #1d3b6b) !important; text-shadow: none; animation: hop 2.4s ease-in-out infinite; }
  @keyframes hop { 8% { transform: translateY(-0.18em) rotate(-6deg); } 16% { transform: translateY(0); } }
</style>
