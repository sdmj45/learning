<script lang="ts">
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import BreakScreen from '$lib/components/BreakScreen.svelte';
  import { db, playRule, type Child } from '$lib/db';
  import { tick } from '../../../engine/playtime';

  let { children } = $props();
  let child = $state.raw<Child>();
  let now = $state(Date.now());
  const locked = $derived(!!child && (child.lockedUntil ?? 0) > now);
  const STEP = 5000;

  /** Ajoute le temps écoulé à l'écran ; la pause est enregistrée pour résister au rechargement. */
  async function count(elapsed: number) {
    const found = await db.children.get(page.params.id!);
    if (!found) return;
    now = Date.now();
    const state = { playMs: found.playMs ?? 0, lastPlayAt: found.lastPlayAt ?? 0, lockedUntil: found.lockedUntil ?? 0 };
    const next = tick(state, playRule(found), now, elapsed);
    if (next !== state) await db.children.update(found.id, { ...next });
    child = { ...found, ...next };
  }

  onMount(() => {
    void count(0);
    const counter = setInterval(() => document.visibilityState === 'visible' && !locked && count(STEP), STEP);
    const clock = setInterval(() => (now = Date.now()), 1000);
    return () => {
      clearInterval(counter);
      clearInterval(clock);
    };
  });

  function release() {
    if (child) {
      void db.children.update(child.id, { lockedUntil: 0, playMs: 0 });
      child = { ...child, lockedUntil: 0, playMs: 0 };
    }
  }
</script>

{#if locked && child}
  <BreakScreen {child} seconds={Math.ceil((child.lockedUntil! - now) / 1000)} onrelease={release} />
{:else}
  <!-- Recrée la page quand l'enfant ou l'activité change, pour ne pas garder l'état précédent. -->
  {#key page.url.pathname}
    {@render children()}
  {/key}
{/if}
