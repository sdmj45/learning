<script lang="ts">
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import { gradeOf } from '../../../../engine/curriculum';
  import { scoreReading, type Reading } from '../../../../engine/readAloud';
  import Confetti from '$lib/components/Confetti.svelte';
  import { db, type Child } from '$lib/db';
  import { sentencesFor } from '$lib/content/repeat';
  import { chime } from '$lib/fun';
  import { t as tt } from '$lib/i18n';
  import { activeMode, canRecognize, listen, modelError, type Status } from '$lib/recognition';
  import { speak } from '$lib/speech';
  import Pose from '$lib/components/Pose.svelte';

  const t = (key: string, vars?: Record<string, string | number>) => tt(key, vars, 'en');
  const childId = page.params.id!;
  let child = $state<Child>();
  let list = $state<ReturnType<typeof sentencesFor>>([]);
  let index = $state(0);
  let reading = $state<Reading>();
  let recording = $state(false);
  let error = $state('');
  let status = $state<Status>();
  let detail = $state('');
  let lastError = $state('');
  let stop: (() => void) | undefined;
  const supported = canRecognize();
  /** Sans reconnaissance qui marche (ou après une panne), l'enfant lit à voix haute et s'auto-évalue : jamais de blocage. */
  let fallback = $state(false);
  const manual = $derived(!supported || fallback);
  const sentence = $derived(list[index]);
  const young = $derived(!!child && new Date().getFullYear() - child.birthYear < 7);

  onMount(async () => {
    child = await db.children.get(childId);
    if (child) list = sentencesFor(gradeOf(child)).slice(0, 6);
  });

  const hear = (text = sentence.text) => speak(text, undefined, young, 'en');

  /** Un seul toucher : commence à écouter ; l'écoute s'arrête toute seule après un silence (ou en retouchant). */
  async function start() {
    if (recording) return stop?.();
    if (!sentence) return;
    globalThis.speechSynthesis?.cancel();
    error = '';
    reading = undefined;
    recording = true;
    const session = listen('en-GB', (s, d) => {
      status = s;
      detail = d ?? '';
    });
    stop = session.stop;
    const { text, error: err, detail: why } = await session.result;
    lastError = err ? `${err}${why ? ` — ${why}` : ''}` : '';
    recording = false;
    status = undefined;
    if (err === 'switched') {
      error = t('repeat.switched');
      return;
    }
    if (err && err !== 'no-speech' && err !== 'aborted' && err !== 'not-allowed' && err !== 'audio-capture' && err !== 'switched') {
      fallback = true;
      return;
    }
    if (err && err !== 'no-speech' && err !== 'aborted') {
      error = t(err === 'not-allowed' ? 'repeat.denied' : err === 'audio-capture' ? 'repeat.nomic' : err === 'local-failed' && !modelError ? 'repeat.failed' : 'repeat.offline');
      return;
    }
    const result = scoreReading(sentence.text, text);
    if (result.stars === 0) {
      error = t('repeat.nothing');
      return;
    }
    await finish(result, text);
  }

  /** L'enfant dit « j'ai bien lu » : trois étoiles, sans reconnaissance. */
  async function selfRated() {
    const words = sentence.text.split(/\s+/).map((word) => ({ word, ok: true }));
    await finish({ stars: 3, words } as Reading, '');
  }

  async function finish(result: Reading, text: string) {
    reading = result;
    if (result.stars === 3) chime();
    await db.attempts.add({
      id: crypto.randomUUID(),
      childId,
      conceptId: 'en.repeat',
      activityId: 'en-repeat',
      instanceId: `${sentence.id}-${Date.now()}`,
      exercise: { templateId: 'repeat', seed: 0, params: { sentence: sentence.id }, contentVersion: '1' },
      mode: 'training',
      stage: 'practise',
      difficulty: 2,
      answer: text,
      inputMethod: manual ? 'tap' : 'voice',
      correct: result.stars >= 2,
      hintsUsed: 0,
      timeMs: 0,
      errorType: null,
      explanationScore: null,
      at: Date.now()
    });
  }

  function next() {
    reading = undefined;
    error = '';
    index = (index + 1) % Math.max(list.length, 1);
    if (list[index]) hear(list[index].text);
  }
</script>

<p><a class="button" href="/enfant/{childId}?matiere=english">← {t('back')}</a></p>
<h1>🎤 {t('repeat.title')}</h1>

{#if manual}
  <p class="card notice">{t('repeat.manual')}</p>
{/if}

{#if sentence}
  <div class="card say">
    <p class="sentence">
      {#if reading}
        {#each reading.words as w, i (i)}
          <button class="word" class:ok={w.ok} class:bad={!w.ok} onclick={() => hear(w.word)} aria-label={w.word}>{w.word}</button>
        {/each}
      {:else}
        {sentence.text}
      {/if}
    </p>
    {#if reading}
      <p class="stars" aria-label={t('repeat.stars', { n: reading.stars })}>{'⭐'.repeat(reading.stars)}{'☆'.repeat(3 - reading.stars)}</p>
      <p>{t(`repeat.say.${reading.stars}`)}</p>
      {#if reading.stars < 3}<p class="small">{t('repeat.tap-red')}</p>{/if}
      {#if reading.stars === 3}<Confetti />{/if}
    {/if}
    {#if recording}
      <p class="notice live" role="status">
        {#if status === 'loading'}⏬ {t('repeat.loading')} {detail}{:else if status === 'thinking'}🧠 {t('repeat.thinking')}{:else}🎙️ {t('repeat.recording')}{/if}
      </p>
    {/if}
    {#if error}<p class="notice">{#if error === t('repeat.offline')}<Pose pose="offline" size={140} /><br />{/if}{error}</p>{/if}
    <details class="small">
      <summary>{t('repeat.diag')}</summary>
      <p>{activeMode() === 'local' ? t('repeat.diag.local') : t('repeat.diag.web')}{#if lastError}<br />⚠️ {lastError}{/if}{#if modelError}<br />⚠️ {modelError}{/if}</p>
    </details>
    <p class="row">
      <button onclick={() => hear()}>🔊 {t('repeat.listen')}</button>
      {#if manual}
        <button class="primary" disabled={!!reading} onclick={selfRated}>✅ {t('repeat.done')}</button>
      {:else}
        <button class="primary" onclick={start}>{recording ? `⏹️ ${t('repeat.stop')}` : `🎤 ${t('repeat.tap')}`}</button>
      {/if}
      <button onclick={next}>{t('repeat.next')} ➡️</button>
    </p>
  </div>
{/if}

<style>
  .sentence { font-size: 2rem; }
  .word { font-size: 2rem; border: 0; background: none; padding: 0 0.2em; border-radius: 0.3em; cursor: pointer; }
  .ok { color: #1f9d55; }
  .bad { color: #d6336c; text-decoration: underline wavy; }
  .stars { font-size: 2.5rem; }
</style>
