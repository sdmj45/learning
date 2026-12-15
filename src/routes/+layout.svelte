<script lang="ts">
  import '../app.css';
  import Scenery from '$lib/components/Scenery.svelte';
  import FullscreenButton from '$lib/components/FullscreenButton.svelte';
  import MusicButton from '$lib/components/MusicButton.svelte';
  import '$lib/install.svelte';
  import UpdateBanner from '$lib/components/UpdateBanner.svelte';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { account, refresh } from '$lib/account.svelte';
  import { onMount } from 'svelte';
  let { children } = $props();

  /** Pages ouvertes à tous : présentation, pages légales, connexion (et « / », qui présente l'application aux visiteurs non connectés). */
  const PUBLIC = ['/', '/decouvrir', '/connexion', '/contact', '/mentions-legales', '/confidentialite', '/conditions'];
  const blocked = $derived(account.ready && ((account.gate && !account.me) || (account.soft && !account.passed)));
  onMount(refresh);
  $effect(() => {
    if (blocked && !PUBLIC.includes(page.url.pathname)) void goto(account.gate ? `/connexion?next=${encodeURIComponent(page.url.pathname)}` : '/', { replaceState: true });
  });
</script>

<Scenery />
<MusicButton />
<FullscreenButton />
<img class="couyaya noprint" src="/logo.svg" alt="Couyaya" width="1120" height="400" />

<main>
  <UpdateBanner />
  {#if (blocked || !account.ready) && !PUBLIC.includes(page.url.pathname)}
    <p class="notice">…</p>
  {:else}
    {@render children()}
  {/if}
</main>
