<script lang="ts">
  import '../app.css';
  import Scenery from '$lib/components/Scenery.svelte';
  import FullscreenButton from '$lib/components/FullscreenButton.svelte';
  import MusicButton from '$lib/components/MusicButton.svelte';
  import '$lib/install.svelte';
  import UpdateBanner from '$lib/components/UpdateBanner.svelte';
  import SyncNotice from '$lib/components/SyncNotice.svelte';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { account, hasProduct, refresh } from '$lib/account.svelte';
  import { onMount } from 'svelte';
  let { children } = $props();

  /** Pages ouvertes à tous : présentation, pages légales, connexion (et « / », qui présente l'application aux visiteurs non connectés). */
  const PUBLIC = ['/', '/decouvrir', '/code', '/connexion', '/contact', '/mentions-legales', '/confidentialite', '/conditions'];
  /** Pages qui gèrent elles-mêmes leur accès (portail d'invitation propre). */
  const SELF_GATED = ['/code/app'];
  const adult = $derived(page.url.pathname.startsWith('/code/'));
  const blocked = $derived(account.ready && (account.gate ? !hasProduct('learn') : account.soft && !account.passed));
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
    // Synchronisation multi-appareils (seulement si un parent l'a activée sur cet appareil).
    if (account.me) void import('$lib/sync.svelte').then((m) => m.startSync());
  });
  $effect(() => {
    if (blocked && !PUBLIC.includes(page.url.pathname) && !SELF_GATED.includes(page.url.pathname)) void goto(account.gate && !account.me ? `/connexion?next=${encodeURIComponent(page.url.pathname)}` : '/', { replaceState: true });
  });
</script>

{#if !adult}
  <Scenery />
  <MusicButton />
  <FullscreenButton />
{/if}
<img class="couyaya noprint" src="/couyaya-logo.png" alt="Couyaya" width="484" height="322" />

<main class:adult>
  <UpdateBanner />
  <SyncNotice />
  {#if (blocked || !account.ready) && !PUBLIC.includes(page.url.pathname) && !SELF_GATED.includes(page.url.pathname)}
    <p class="notice">…</p>
  {:else}
    {@render children()}
  {/if}
</main>

<style>
  :global(body:has(main.adult)) { background: #f0f4f8; }
  :global(body:has(main.adult))::before { display: none; }
</style>
