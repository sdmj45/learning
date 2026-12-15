<script lang="ts">
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { currentChild } from '$lib/session';
  import BreakScreen from '$lib/components/BreakScreen.svelte';
  import { db, goalMin, playRule, todayMs, type Child } from '$lib/db';
  import { t } from '$lib/i18n';
  import { tick, warning } from '../../../engine/playtime';
  import { dailyGoal } from '../../../engine/report';
  import { bell } from '$lib/fun';
  import { speak } from '$lib/speech';
  import { petName } from '$lib/pet';
  import { ageMode } from '../../../engine/ageMode';

  let { children } = $props();
  /** Chaque enfant n'ouvre que son propre profil, après avoir tapé son code. */
  const allowed = $derived(currentChild() === page.params.id);
  $effect(() => {
    if (!allowed) void goto('/', { replaceState: true });
  });
  let child = $state.raw<Child>();
  let now = $state(Date.now());
  /** Temps joué aujourd'hui, relu à chaque relevé. */
  let played = $state(0);
  const locked = $derived(!!child && (child.lockedUntil ?? 0) > now);
  const STEP = 5000;
  /** Temps de jeu restant avant la pause, affiché à la seconde entre deux relevés. */
  const left = $derived.by(() => {
    if (!child) return 0;
    const since = Math.min(STEP, Math.max(0, now - (child.lastPlayAt ?? now)));
    return Math.max(0, Math.ceil((playRule(child).playMin * 60_000 - (child.playMs ?? 0) - since) / 1000));
  });
  const time = $derived(new Date(now).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }));

  /** Alerte avant la pause : un grand message, une sonnerie et la phrase lue à voix haute. */
  let alert = $state<string>();
  let before: number | undefined;
  let hide: ReturnType<typeof setTimeout> | undefined;
  $effect(() => {
    if (!child || locked) {
      before = undefined;
      alert = undefined;
      return;
    }
    const passed = warning(before, left);
    before = left;
    if (!passed) return;
    const message = t(passed > 60 ? 'timer.soon.minutes' : 'timer.soon.seconds', { pet: petName(child) });
    alert = message;
    bell();
    clearTimeout(hide);
    hide = setTimeout(() => (alert = undefined), 9000);
    // La voix après la sonnerie.
    setTimeout(() => void speak(message, undefined, true), 1500);
  });

  /** Réponses données aujourd'hui : chacune compte au moins 30 s d'effort, pour que la barre avance dès la première réponse. */
  let answers = $state(0);
  const goal = $derived(child ? dailyGoal(Math.max(played, answers * 30_000), goalMin(child)) : undefined);
  /** Félicite une seule fois, quand l'objectif passe de non atteint à atteint (pas à l'ouverture). */
  let wasReached: boolean | undefined;
  $effect(() => {
    if (!goal || !child) return;
    if (wasReached === false && goal.reached) {
      const message = t('goal.reached', { pet: petName(child) });
      alert = message;
      bell();
      clearTimeout(hide);
      hide = setTimeout(() => (alert = undefined), 9000);
      setTimeout(() => void speak(message, undefined, true), 1500);
    }
    wasReached = goal.reached;
  });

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
    played = await todayMs(found.id, now);
    const today = new Date(now).toDateString();
    answers = (await db.attempts.where({ childId: found.id }).toArray()).filter((a) => new Date(a.at).toDateString() === today).length;
  }

  onMount(() => {
    void count(0);
    const counter = setInterval(() => document.visibilityState === 'visible' && !locked && count(STEP), STEP);
    const clock = setInterval(() => (now = Date.now()), 1000);
    const onAnswer = () => void count(0);
    addEventListener('couyaya:answer', onAnswer);
    return () => {
      removeEventListener('couyaya:answer', onAnswer);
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
      {#if goal}<span class="small goal" class:done={goal.reached}>🎯 {goal.reached ? '✅' : ''} <progress class="goalbar" max="100" value={goal.percent} aria-label={t('goal.progress', { n: goal.minutes, goal: goal.goal })}></progress></span>{/if}
    </div>
  {/if}
  {#if alert}
    <button class="warn noprint pop" onclick={() => (alert = undefined)} aria-live="assertive"><span aria-hidden="true">⏰</span> {alert}</button>
  {/if}
  <!-- Mode tout-petits (selon l'année de naissance) : grands boutons, peu de texte, consigne lue à voix haute. -->
  <div class:toddler={ageMode(child?.birthYear ?? 0) === 'toddler' && !!child}>
    {#key page.url.pathname}
      {@render children()}
    {/key}
  </div>
{/if}
