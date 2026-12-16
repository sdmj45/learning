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
  /** Seules ces pages peuvent être indexées (aussi réglé côté serveur dans static/_headers) ; tout le reste est noindex. */
  const INDEXABLE = ['/decouvrir', '/contact'];
  const blocked = $derived(account.ready && ((account.gate && !account.me) || (account.soft && !account.passed)));
  onMount(async () => {
    // Mesure d'audience sans cookie (Cloudflare Web Analytics) : seulement sur les pages publiques, jamais dans l'espace enfant ni parents.
    const beacon = import.meta.env.VITE_CF_BEACON as string | undefined;
    if (beacon && PUBLIC.includes(page.url.pathname)) {
      const script = document.createElement('script');
      script.defer = true;
      script.src = 'https://static.cloudflareinsights.com/beacon.min.js';
      script.dataset.cfBeacon = JSON.stringify({ token: beacon, spa: false });
      document.head.append(script);
    }
    await refresh();
    // Rapport hebdomadaire (si le parent l'a activé) : met le résumé à jour en arrière-plan.
    if (account.me) void import('$lib/weeklyPush').then((m) => m.pushWeeklyIfDue());
  });
  $effect(() => {
    if (blocked && !PUBLIC.includes(page.url.pathname)) void goto(account.gate ? `/connexion?next=${encodeURIComponent(page.url.pathname)}` : '/', { replaceState: true });
  });
</script>

<svelte:head>
  {#if !INDEXABLE.includes(page.url.pathname)}<meta name="robots" content="noindex, nofollow" />{/if}
</svelte:head>

<Scenery />
<MusicButton />
<FullscreenButton />
<img class="couyaya noprint" src="/couyaya-logo.png" alt="Couyaya" width="484" height="322" />

<main>
  <UpdateBanner />
  {#if (blocked || !account.ready) && !PUBLIC.includes(page.url.pathname)}
    <p class="notice">…</p>
  {:else}
    {@render children()}
  {/if}
</main>
