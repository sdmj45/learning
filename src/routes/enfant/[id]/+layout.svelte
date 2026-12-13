<script lang="ts">
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { currentChild } from '$lib/session';
  import BreakScreen from '$lib/components/BreakScreen.svelte';
  import { db, playRule, type Child } from '$lib/db';
  import { t } from '$lib/i18n';
  import { tick } from '../../../engine/playtime';

  let { children } = $props();
  /** Chaque enfant n'ouvre que son propre profil, après avoir tapé son code. */
  const allowed = $derived(currentChild() === page.params.id);
  $effect(() => {
    if (!allowed) void goto('/', { replaceState: true });
  });
  let child = $state.raw<Child>();
  let now = $state(Date.now());
  const locked = $derived(!!child && (child.lockedUntil ?? 0) > now);
  const STEP = 5000;
  /** Temps de jeu restant avant la pause, affiché à la seconde entre deux relevés. */
  const left = $derived.by(() => {
    if (!child) return 0;
    const since = Math.min(STEP, Math.max(0, now - (child.lastPlayAt ?? now)));
    return Math.max(0, Math.ceil((playRule(child).playMin * 60_000 - (child.playMs ?? 0) - since) / 1000));
  });
  const time = $derived(new Date(now).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }));

  /** Ajoute le temps écoulé à l'écran ; la pause est enregistrée pour résister au rechargement. */
  async function count(elapsed: number) {
    if (!allowed) return;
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

{#if !allowed}
  <!-- redirection vers la saisie du code -->
{:else if locked && child}
  <BreakScreen {child} seconds={Math.ceil((child.lockedUntil! - now) / 1000)} onrelease={release} />
{:else}
  <!-- Recrée la page quand l'enfant ou l'activité change, pour ne pas garder l'état précédent. -->
  {#if child}
    <!-- Toujours visible : l'enfant voit le temps de jeu diminuer avant la pause. -->
    <div class="timer noprint" class:soon={left <= 120}>
      <span class="small">🕒 {time}</span>
      <strong>⏳ <span class="word">{t('timer.left')}</span> {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</strong>
      <progress max={playRule(child).playMin * 60} value={left} aria-label={t('timer.label')}></progress>
    </div>
  {/if}
  {#key page.url.pathname}
    {@render children()}
  {/key}
{/if}
