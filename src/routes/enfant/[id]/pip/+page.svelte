<script lang="ts">
  import E from '$lib/components/E.svelte';
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import Duck3D from '$lib/components/Duck3D.svelte';
  import Mascot from '$lib/components/Mascot.svelte';
  import { childAttempts, db, type Child } from '$lib/db';
  import { chime, level, levelPoints } from '$lib/fun';
  import { t } from '$lib/i18n';
  import { speak } from '$lib/speech';
  import { petName, petTitle } from '$lib/pet';
  import { childRewards } from '$lib/stars';
  import { nextSouvenirIn, souvenir, souvenirCount } from '../../../../engine/souvenirs';

  const childId = page.params.id!;
  const HEARTS = ['💖', '✨', '🌈', '🍓', '⭐'];
  let child = $state<Child>();
  let score = $state(0);
  let best = $state(0);
  let stars = $state(0);
  let taps = $state(0);
  const petLevel = $derived(level(best));
  let duck3d = $state<Duck3D>();
  const pet = $derived(petName(child));
  const girl = $derived(child?.gender === 'girl');

  onMount(async () => {
    child = await db.children.get(childId);
    ({ points: score, best, stars } = childRewards(await childAttempts(childId)));
  });

  /** Toucher Pip le fait sauter, chanter et parler. */
  function play() {
    taps++;
    duck3d?.jump();
    chime();
    speak(t(`pet.say.${taps % 4}`, { pet }), undefined, !!child && new Date().getFullYear() - child.birthYear < 7);
  }
</script>

<p><a class="button" href="/enfant/{childId}">← {t('back')}</a></p>

{#if child}
  <h1>{t('pet.house', { name: child.displayName, pet })}</h1>
  <div class="house">
    <button class="pet" onclick={play} aria-label={t('pet.touch', { pet })}>
      {#key petLevel}
        <Duck3D bind:this={duck3d} level={petLevel} height="min(46vh, 20rem)">
          {#snippet fallback()}{#key taps}<Mascot level={petLevel} size={240} happy={taps > 0} {girl} />{/key}{/snippet}
        </Duck3D>
      {/key}
    </button>
    {#key taps}
      {#if taps > 0}
        <span class="burst" aria-hidden="true">{#each HEARTS as h, i (h)}<i style="--i:{i}">{h}</i>{/each}</span>
      {/if}
    {/key}
  </div>
  <p class="tile"><strong>{t('pet.touch', { pet })}</strong></p>
  <p class="tile"><a class="button" href="/enfant/{childId}/profil">✏️ {t('pet.rename', { pet })}</a></p>
  <p class="tile score"><E t="🏆" /> {t('points', { n: score })}</p>

  <h2>🎁 {t('pet.souvenirs', { pet })}</h2>
  <p class="small">{t('pet.souvenirs.intro', { pet })}</p>
  <p class="tile"><progress max="25" value={25 - nextSouvenirIn(stars)} aria-label={t('pet.souvenir.next', { n: nextSouvenirIn(stars), got: souvenirCount(stars) })}></progress> {t('pet.souvenir.next', { n: nextSouvenirIn(stars), got: souvenirCount(stars) })}</p>
  <div class="grid">
    {#each Array.from({ length: Math.min(souvenirCount(stars), 24) }, (_, i) => souvenir(souvenirCount(stars) - i)) as s (s.n)}
      <div class="card tile"><img src="/clay/{s.id}.webp" style:filter={s.filter} alt="" width="72" height="72" loading="lazy" draggable="false" /><p class="small">#{s.n}{s.edition > 1 ? ` · ×${s.edition}` : ''}</p></div>
    {/each}
  </div>

  <h2>{t('pet.evolutions', { pet })}</h2>
  <div class="grid bounce">
    {#each { length: Math.max(11, petLevel + 2) } as _, n (n)}
      <div class="card tile" class:locked={n > petLevel} class:recommended={n === petLevel}>
        <Mascot level={n} size={90} {girl} />
        <p><strong>{t(petTitle(child, n), { pet })}</strong></p>
        <p class="small"><E t={n > petLevel ? '🔒 ' : '✅ '} />{levelPoints(n)} <E t="🏆" /></p>
      </div>
    {/each}
  </div>
{/if}

<style>
  .house { position: relative; display: flex; justify-content: center; }
  .pet { background: radial-gradient(circle, #fff 45%, #fff0 72%); border: 0; box-shadow: none; padding: 1rem; width: min(92vw, 28rem); }
  .locked { filter: grayscale(1); opacity: 0.55; }
  .burst { position: absolute; left: 50%; top: 45%; pointer-events: none; }
  .burst i { position: absolute; font-size: 2.5rem; font-style: normal; animation: fly 1.1s ease-out forwards; }
  @keyframes fly {
    to { transform: translate(calc((var(--i) - 2) * 6rem), calc(-9rem - var(--i) * 0.8rem)) rotate(40deg) scale(1.4); opacity: 0; }
  }
</style>
