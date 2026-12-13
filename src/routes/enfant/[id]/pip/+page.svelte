<script lang="ts">
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import Mascot from '$lib/components/Mascot.svelte';
  import { childAttempts, db, type Child } from '$lib/db';
  import { chime, level, levelPoints } from '$lib/fun';
  import { t } from '$lib/i18n';
  import { speak } from '$lib/speech';
  import { childRewards } from '$lib/stars';

  const childId = page.params.id!;
  const HEARTS = ['💖', '✨', '🌈', '🍓', '⭐'];
  let child = $state<Child>();
  let score = $state(0);
  let best = $state(0);
  let taps = $state(0);
  const petLevel = $derived(level(best));

  onMount(async () => {
    child = await db.children.get(childId);
    ({ points: score, best } = childRewards(await childAttempts(childId)));
  });

  /** Toucher Pip le fait sauter, chanter et parler. */
  function play() {
    taps++;
    chime();
    speak(t(`pet.say.${taps % 4}`), undefined, !!child && new Date().getFullYear() - child.birthYear < 7);
  }
</script>

<p><a href="/enfant/{childId}">← {t('back')}</a></p>

{#if child}
  <h1>{t('pet.house', { name: child.displayName })}</h1>
  <div class="house">
    <button class="pet" onclick={play} aria-label={t('pet.touch')}>
      {#key taps}<Mascot level={petLevel} size={240} happy={taps > 0} />{/key}
    </button>
    {#key taps}
      {#if taps > 0}
        <span class="burst" aria-hidden="true">{#each HEARTS as h, i (h)}<i style="--i:{i}">{h}</i>{/each}</span>
      {/if}
    {/key}
  </div>
  <p class="tile"><strong>{t('pet.touch')}</strong></p>
  <p class="tile score">🏆 {t('points', { n: score })}</p>

  <h2>{t('pet.evolutions')}</h2>
  <div class="grid bounce">
    {#each { length: Math.max(11, petLevel + 2) } as _, n (n)}
      <div class="card tile" class:locked={n > petLevel} class:recommended={n === petLevel}>
        <Mascot level={n} size={90} />
        <p><strong>{t(`pet.title.${Math.min(n, 10)}`)}</strong></p>
        <p class="small">{n > petLevel ? '🔒 ' : '✅ '}{levelPoints(n)} 🏆</p>
      </div>
    {/each}
  </div>
{/if}

<style>
  .house { position: relative; display: flex; justify-content: center; }
  .pet { background: radial-gradient(circle, #fff 45%, #fff0 72%); border: 0; box-shadow: none; padding: 2rem; }
  .locked { filter: grayscale(1); opacity: 0.55; }
  .burst { position: absolute; left: 50%; top: 45%; pointer-events: none; }
  .burst i { position: absolute; font-size: 2.5rem; font-style: normal; animation: fly 1.1s ease-out forwards; }
  @keyframes fly {
    to { transform: translate(calc((var(--i) - 2) * 6rem), calc(-9rem - var(--i) * 0.8rem)) rotate(40deg) scale(1.4); opacity: 0; }
  }
</style>
