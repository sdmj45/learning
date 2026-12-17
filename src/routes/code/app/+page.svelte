<script lang="ts">
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { account, hasProduct, useInvite } from '$lib/account.svelte';
  import { formatInvite } from '$lib/softGate';
  import { EXAM_SECONDS, dailyQuestions, emptyProgress, examThemes, isCorrect, mergeProgress, migrateProgress, mistakeBook, pickExam, practiceOrder, record, recordExam, themeStats, type CodePack, type CodeQuestion, type Lang, type Progress } from '$lib/code/engine';
  import { text } from '$lib/code/strings';
  import { hasVoice, loadVoice, playVoice, stopVoice } from '$lib/code/voice';
  import SyncBox from '$lib/code/SyncBox.svelte';
  import Dashboard from '$lib/code/Dashboard.svelte';
  import { touchCode } from '$lib/sync.svelte';

  const KEY = 'couyaya.code.v1';
  let lang = $state<Lang>('fr');
  let progress = $state<Progress>(emptyProgress());
  let pack = $state<CodePack>();
  const t = (k: Parameters<typeof text>[1], v: Record<string, string | number> = {}) => text(lang, k, v);

  const allowed = $derived(account.ready && hasProduct('code'));
  let wrongProduct = $state(false);
  let invite = $state('');
  let wrong = $state(false);
  let busy = $state(false);

  type Run = { mode: 'practice' | 'exam'; title: string; questions: CodeQuestion[]; pass: number; index: number; picked: number[]; checked: boolean; log: { q: CodeQuestion; picked: number[]; ok: boolean }[]; done: boolean };
  let run = $state<Run>();
  // Lecture à voix haute : auto en examen par défaut, désactivée par défaut à l'entraînement.
  let autoExam = $state(true);
  let autoPractice = $state(true);
  let autoNext = $state(true);
  /** Relecture d'une question déjà répondue (séries d'entraînement seulement) : index dans le journal. */
  let peek = $state<number | null>(null);
  let voiceReady = $state(false);
  let speaking = $state(false);

  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}');
      if (['fr', 'en', 'zh'].includes(saved.lang)) lang = saved.lang;
      else if (navigator.language.startsWith('zh')) lang = 'zh';
      else if (navigator.language.startsWith('en')) lang = 'en';
      if (typeof saved.autoExam === 'boolean') autoExam = saved.autoExam;
      if (saved.voiceV === 2 && typeof saved.autoPractice === 'boolean') autoPractice = saved.autoPractice;
      if (typeof saved.autoNext === 'boolean') autoNext = saved.autoNext;
      if (saved.progress) progress = migrateProgress(saved.progress);
    } catch {
      /* stockage indisponible */
    }
  }
  onMount(load);
  /** Après une synchronisation : relit la progression fusionnée (déjà écrite sur l'appareil). */
  function reloadProgress() {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}');
      if (saved.progress) progress = migrateProgress(saved.progress);
    } catch {
      /* ignoré */
    }
  }
  $effect(() => {
    if (allowed) void loadVoice().then(() => (voiceReady = true));
  });
  $effect(() => {
    const id = current?.id;
    const checked = run?.checked;
    stopVoice();
    speaking = false;
    if (id && voiceReady && !checked && hasVoice(id) && (run?.mode === 'exam' ? autoExam : autoPractice)) read(id);
    return stopVoice;
  });
  $effect(() => {
    void run;
    peek = null;
  });
  // Entraînement : bonne réponse → question suivante après 2 s (pas sur une erreur, pas pendant une relecture, pas sur la dernière question).
  $effect(() => {
    if (!run || run.mode !== 'practice' || run.done || !run.checked || peek !== null || !autoNext || speaking) return;
    if (!run.log[run.log.length - 1]?.ok || run.index + 1 >= run.questions.length) return;
    const id = setTimeout(next, 2000);
    return () => clearTimeout(id);
  });
  const peekItem = $derived(run && run.mode === 'practice' && peek !== null && peek < run.index ? run.log[peek] : undefined);
  function read(id: string) {
    void playVoice(id, (p) => (speaking = p)).then(() => (speaking = false));
  }
  $effect(() => {
    if (account.ready && account.gate && !account.me) void goto('/connexion?next=/code/app', { replaceState: true });
  });
  $effect(() => {
    if (allowed && !pack) void import('../../../../content/code/questions.yaml').then((m) => { const p = m.default as unknown as CodePack; pack = { ...p, questions: p.questions.filter((q) => q.review !== 'pending') }; });
  });
  function save() {
    try {
      // Une synchronisation a pu écrire des réponses d'un autre appareil depuis la lecture : on fusionne avant d'écrire.
      const stored = JSON.parse(localStorage.getItem(KEY) ?? '{}');
      if (stored.progress) progress = mergeProgress(migrateProgress(stored.progress), migrateProgress($state.snapshot(progress)));
      localStorage.setItem(KEY, JSON.stringify({ lang, voiceV: 2, autoExam, autoPractice, autoNext, progress: $state.snapshot(progress) }));
      touchCode();
    } catch {
      /* ignoré */
    }
  }
  const setLang = (l: Lang) => {
    lang = l;
    save();
  };
  async function enter(event: SubmitEvent) {
    event.preventDefault();
    busy = true;
    const r = await useInvite(invite, 'code');
    wrong = r !== 'ok';
    wrongProduct = r === 'product';
    busy = false;
  }

  const seed = () => (Date.now() & 0x7fffffff) >>> 0;
  function startPractice(theme: string, title: string) {
    if (!pack) return;
    const qs = practiceOrder(pack.questions, progress, theme, seed());
    if (qs.length) run = { mode: 'practice', title, questions: qs, pass: 0, index: 0, picked: [], checked: false, log: [], done: false };
  }
  function startExam() {
    if (!pack) return;
    const e = pickExam(pack.questions, seed(), pack.exam);
    run = { mode: 'exam', title: t('exam'), questions: e.questions, pass: e.pass, index: 0, picked: [], checked: false, log: [], done: false };
  }
  function startMistakes() {
    if (!pack) return;
    const qs = mistakeBook(pack.questions, progress).map((b) => b.q);
    if (qs.length) run = { mode: 'practice', title: t('mistakes'), questions: qs, pass: 0, index: 0, picked: [], checked: false, log: [], done: false };
  }
  function startDaily(n: number) {
    if (!pack) return;
    const qs = dailyQuestions(pack.questions, progress, pack.themes, n, seed());
    if (qs.length) run = { mode: 'practice', title: t('daily'), questions: qs, pass: 0, index: 0, picked: [], checked: false, log: [], done: false };
  }
  function setDate(date: string | undefined) {
    progress = { ...progress, examDate: date, examDateAt: Date.now() };
    save();
  }
  const current = $derived(run && !run.done ? run.questions[run.index] : undefined);
  function toggle(i: number) {
    if (!run || run.checked) return;
    const single = current!.answers.length === 1;
    run.picked = single ? [i] : run.picked.includes(i) ? run.picked.filter((x) => x !== i) : [...run.picked, i];
  }
  function validate() {
    if (!run || !current) return;
    const ok = isCorrect(current, run.picked);
    run.log.push({ q: current, picked: [...run.picked], ok });
    progress = record(progress, current.id, ok);
    save();
    if (run.mode === 'practice') run.checked = true;
    else next();
  }
  function next() {
    if (!run) return;
    if (run.index + 1 >= run.questions.length) {
      run.done = true;
      if (run.mode === 'exam') {
        progress = recordExam(progress, { at: Date.now(), score: run.log.filter((l) => l.ok).length, total: run.questions.length, pass: run.pass, themes: examThemes(run.log) });
        save();
      }
      return;
    }
    run.index++;
    run.picked = [];
    run.checked = false;
  }
  // Examen : 20 s par question, à zéro on valide ce qui est coché (sans réponse = faux).
  let left = $state(EXAM_SECONDS);
  $effect(() => {
    if (!run || run.mode !== 'exam' || run.done) return;
    void run.index;
    left = EXAM_SECONDS;
    const end = Date.now() + EXAM_SECONDS * 1000;
    const id = setInterval(() => {
      left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      if (left <= 0) {
        clearInterval(id);
        validate();
      }
    }, 250);
    return () => clearInterval(id);
  });
  const score = $derived(run ? run.log.filter((l) => l.ok).length : 0);
  const letters = ['A', 'B', 'C', 'D'];
  const date = (at: number) => new Date(at).toLocaleDateString(lang === 'zh' ? 'zh-CN' : lang);
</script>

<svelte:head>
  <title>{t('title')} — Couyaya</title>
  <meta name="robots" content="noindex, nofollow" />
</svelte:head>

<div class="code" lang={lang}>
  <header>
    <h1>{t('title')}</h1>
    <nav class="lang" aria-label="Langue / Language / 语言">
      {#each ['fr', 'en', 'zh'] as l (l)}<button class:on={lang === l} onclick={() => setLang(l as Lang)}>{l === 'zh' ? '中文' : l.toUpperCase()}</button>{/each}
    </nav>
  </header>
  <p class="beta">{t('beta')}</p>

  {#if !account.ready}
    <p>…</p>
  {:else if !allowed}
    {#if !account.gate}
      <section class="panel">
        <h2>🔒 {t('gateTitle')}</h2>
        <p>{t('gateText')}</p>
        <form onsubmit={enter}>
          <label>{t('code')} <input value={invite} oninput={(e) => (invite = e.currentTarget.value = formatInvite(e.currentTarget.value))} autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="XXXXX-XXXXX" maxlength="11" /></label>
          <button class="primary" disabled={busy || !invite.trim()}>{t('gateGo')}</button>
        </form>
        {#if wrong}<p class="err" role="alert">{wrongProduct ? t('gateWrongProduct') : t('gateWrong')}</p>{/if}
        <p><a href="/contact?sujet=invite-code">{t('gateAsk')}</a></p>
      </section>
    {:else if account.me}
      <section class="panel">
        <h2>🔒 {t('gateTitle')}</h2>
        <p>{t('noAccess')}</p>
        <p><a href="/contact?sujet=invite-code">{t('gateAsk')}</a></p>
      </section>
    {/if}
  {:else if !pack}
    <p>…</p>
  {:else if !run}
    <section class="panel">
      <h2>{t('exam')}</h2>
      <p>{t('examText', { n: pack.exam.total, p: pack.exam.pass })}</p>
      <p class="small">{t('examRules', { s: EXAM_SECONDS })}</p>
      <button class="primary" onclick={startExam}>{t('startExam')}</button>
      <p class="small">🔊 {t('voiceSettings')}</p>
      <label class="small"><input type="checkbox" bind:checked={autoExam} onchange={save} /> {t('autoExam')}</label><br />
      <label class="small"><input type="checkbox" bind:checked={autoPractice} onchange={save} /> {t('autoPractice')}</label><br />
      <label class="small"><input type="checkbox" bind:checked={autoNext} onchange={save} /> {t('autoNext')}</label>
      {#if progress.exams.length}
        <h3>{t('history')}</h3>
        <ul class="plain">{#each [...progress.exams].reverse().slice(0, 5) as e (e.at)}<li>{date(e.at)} · {e.score}/{e.total} · {e.score >= e.pass ? '✅' : '❌'}</li>{/each}</ul>
      {/if}
    </section>
    <Dashboard {progress} {pack} {lang} {t} onreview={startMistakes} onweak={startPractice} onDaily={startDaily} onDate={setDate} />
    <section class="panel">
      <h2>{t('themes')}</h2>
      <ul class="themes">
        {#each pack.themes as th, n (th.id)}
          {@const st = themeStats(progress, pack.questions, th.id)}
          <li class:off={!st.total}>
            <div>
              <strong>{n + 1}. {th.name[lang]}</strong>
              <small>{st.total ? `${t('questions', { n: st.total })} · ${t('progress', { r: st.right, d: st.done })}` : t('soon')}</small>
            </div>
            {#if st.total}<button onclick={() => startPractice(th.id, th.name[lang])}>{t('start')}</button>{/if}
          </li>
        {/each}
      </ul>
    </section>
    <SyncBox {t} onsynced={reloadProgress} />
    <p class="small">{t('disclaimer')}</p>
  {:else if run.done}
    <section class="panel">
      <h2>{run.title} — {t('result')}</h2>
      <p class="big">{t('score', { s: score, n: run.questions.length })}</p>
      {#if run.mode === 'exam'}<p class={score >= run.pass ? 'ok' : 'err'}><strong>{score >= run.pass ? t('passed', { p: run.pass }) : t('failed', { p: run.pass })}</strong></p>{/if}
      {#if run.log.some((l) => !l.ok)}
        <h3>{t('review')}</h3>
        {#each run.log.filter((l) => !l.ok) as l (l.q.id)}
          <article class="rev">
            <p><strong>{l.q.q[lang]}</strong></p>
            <p class="small">{t('yourAnswer')} {l.picked.length ? l.picked.map((i) => letters[i]).join(', ') : t('none')} · {t('correctWas')} {l.q.answers.map((i) => `${letters[i]}. ${l.q.choices[i][lang]}`).join(' ; ')}</p>
            <p class="small"><em>{l.q.explain[lang]}</em></p>
            {#if l.q.ref}<p class="small">{l.q.ref}</p>{/if}
          </article>
        {/each}
      {/if}
      <p class="row"><button class="primary" onclick={() => (run = undefined)}>{t('home')}</button></p>
    </section>
  {:else if peekItem && peek !== null}
    <section class="panel">
      <p class="small">{run.title} · {t('question', { i: peek + 1, n: run.questions.length })} · {t('reviewing')}</p>
      {#if peekItem.q.img}<img class="pic" src={peekItem.q.img} alt="" />{/if}
      <h2 class="q">{peekItem.q.q[lang]}</h2>
      <ul class="choices">
        {#each peekItem.q.choices as c, i (i)}
          <li>
            <div class="choice" class:on={peekItem.picked.includes(i)} class:good={peekItem.q.answers.includes(i)} class:bad={peekItem.picked.includes(i) && !peekItem.q.answers.includes(i)}>
              <span class="letter">{letters[i]}</span><span>{c[lang]}</span>
            </div>
          </li>
        {/each}
      </ul>
      <div class="feedback" class:okbox={peekItem.ok} class:errbox={!peekItem.ok}>
        <strong>{peekItem.ok ? t('right') : t('wrong')}</strong>
        <p><strong>{t('why')} :</strong> {peekItem.q.explain[lang]}</p>
        {#if peekItem.q.ref}<p class="small">{peekItem.q.ref}</p>{/if}
      </div>
      <p class="row">
        {#if peek > 0}<button onclick={() => (peek = peek! - 1)}>{t('prevQ')}</button>{/if}
        {#if peek + 1 < run.index}<button onclick={() => (peek = peek! + 1)}>{t('nextReview')}</button>{/if}
        <button class="primary" onclick={() => (peek = null)}>{t('backCurrent')}</button>
      </p>
    </section>
  {:else if current}
    <section class="panel">
      <p class="small">{run.title} · {t('question', { i: run.index + 1, n: run.questions.length })}{#if run.mode === 'exam'} · <strong class:late={left <= 5} role="timer">⏱ {t('timeLeft', { n: left })}</strong>{/if}</p>
      {#if current.img}<img class="pic" src={current.img} alt="" />{/if}
      <h2 class="q">{current.q[lang]}</h2>
      {#if voiceReady && hasVoice(current.id)}
        <p class="row"><button class="link" onclick={() => (speaking ? (stopVoice(), (speaking = false)) : read(current.id))} aria-label={t('listen')}>{speaking ? '⏹' : '🔊'} {t('listen')}</button></p>
      {/if}
      {#if current.answers.length > 1}<p class="small">{t('multi')}</p>{/if}
      <ul class="choices">
        {#each current.choices as c, i (i)}
          {@const on = run.picked.includes(i)}
          {@const good = run.checked && current.answers.includes(i)}
          {@const bad = run.checked && on && !current.answers.includes(i)}
          <li>
            <button class="choice" class:on class:good class:bad onclick={() => toggle(i)} aria-pressed={on} disabled={run.checked}>
              <span class="letter">{letters[i]}</span><span>{c[lang]}</span>
            </button>
          </li>
        {/each}
      </ul>
      {#if run.checked}
        {@const last = run.log[run.log.length - 1]}
        <div class="feedback" class:okbox={last.ok} class:errbox={!last.ok} role="status">
          <strong>{last.ok ? t('right') : t('wrong')}</strong>
          {#if !last.ok}<p>{t('correctWas')} {current.answers.map((i) => letters[i]).join(', ')}</p>{/if}
          <p><strong>{t('why')} :</strong> {current.explain[lang]}</p>
        </div>
        <p class="row"><button class="primary" onclick={next}>{run.index + 1 >= run.questions.length ? t('result') : t('next')} →</button></p>
      {:else}
        <p class="row"><button class="primary" onclick={validate} disabled={!run.picked.length}>{run.mode === 'exam' && run.index + 1 >= run.questions.length ? t('finish') : run.mode === 'exam' ? t('next') : t('validate')}</button></p>
      {/if}
      {#if run.mode === 'practice' && run.index > 0}<p class="row"><button onclick={() => (peek = run!.index - 1)}>{t('prevQ')}</button></p>{/if}
      <p class="small"><button class="link" onclick={() => (run = undefined)}>{t('quit')}</button></p>
    </section>
  {/if}
</div>

<style>
  .code { font: 1rem/1.55 system-ui, 'Noto Sans SC', 'Noto Sans CJK SC', 'PingFang SC', 'Microsoft YaHei', sans-serif; color: #1f2933; max-width: 46rem; margin: 0 auto; }
  header { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.6rem; }
  h1 { font-family: inherit; font-size: 1.7rem; text-shadow: none; margin: 0.3rem 0; }
  h2, h3 { font-family: inherit; text-shadow: none; }
  .lang { display: flex; gap: 0.3rem; }
  .lang button { min-height: 2.4rem; padding: 0.2rem 0.8rem; border-radius: 0.5rem; background: #fff; border: 1px solid #cbd2d9; box-shadow: none; font-size: 0.95rem; }
  .lang button.on { background: #1b3a5c; color: #fff; border-color: #1b3a5c; }
  .beta { background: #fff7e0; border: 1px solid #f0d58a; border-radius: 0.5rem; padding: 0.5rem 0.8rem; font-size: 0.95rem; }
  .panel { background: #fff; border: 1px solid #d9e2ec; border-radius: 0.8rem; padding: 1rem 1.2rem; margin: 1rem 0; box-shadow: 0 1px 3px #0001; }
  .panel input { font-size: 1.1rem; padding: 0.5rem 0.7rem; border: 1px solid #9aa5b1; border-radius: 0.5rem; letter-spacing: 0.08em; }
  .panel form { display: flex; gap: 0.6rem; flex-wrap: wrap; align-items: end; }
  .panel label { display: grid; gap: 0.2rem; font-weight: 600; }
  button.primary { background: #1b3a5c; color: #fff; border-radius: 0.5rem; border: 0; padding: 0.6rem 1.2rem; font-size: 1rem; min-height: 2.8rem; box-shadow: none; }
  button.primary:disabled { opacity: 0.5; }
  ul.themes, ul.plain, ul.choices { list-style: none; padding: 0; margin: 0; }
  ul.themes li { display: flex; justify-content: space-between; align-items: center; gap: 0.8rem; padding: 0.6rem 0; border-bottom: 1px solid #e4e7eb; }
  ul.themes li.off { opacity: 0.55; }
  ul.themes small { display: block; color: #52606d; }
  ul.themes button { background: #fff; border: 1px solid #1b3a5c; color: #1b3a5c; border-radius: 0.5rem; min-height: 2.4rem; box-shadow: none; padding: 0.2rem 1rem; }
  .q { font-size: 1.25rem; margin: 0.4rem 0 0.8rem; }
  ul.choices { display: grid; gap: 0.5rem; }
  .choice { width: 100%; display: flex; gap: 0.8rem; align-items: center; text-align: left; background: #fff; border: 2px solid #cbd2d9; border-radius: 0.6rem; padding: 0.6rem 0.8rem; font-size: 1.05rem; box-shadow: none; min-height: 3.2rem; color: inherit; }
  .choice .letter { font-weight: 700; width: 1.8rem; height: 1.8rem; display: grid; place-items: center; border-radius: 50%; background: #e4e7eb; flex: none; }
  .choice.on { border-color: #1b3a5c; background: #eef3f9; }
  .choice.good { border-color: #1a8a4a; background: #e6f6ec; }
  .choice.bad { border-color: #c0392b; background: #fdecea; }
  .feedback { margin-top: 0.8rem; padding: 0.7rem 1rem; border-radius: 0.6rem; }
  .okbox { background: #e6f6ec; border: 1px solid #1a8a4a; }
  .errbox { background: #fdecea; border: 1px solid #c0392b; }
  .big { font-size: 2.2rem; font-weight: 800; margin: 0.2rem 0; }
  .ok { color: #1a8a4a; } .err { color: #c0392b; }
  .rev { border-top: 1px solid #e4e7eb; padding-top: 0.5rem; }
  .pic { max-width: 100%; border-radius: 0.5rem; }
  .late { color: #c0392b; }
  .small { font-size: 0.9rem; color: #52606d; }
  button.link { background: none; border: 0; box-shadow: none; color: #52606d; text-decoration: underline; min-height: 0; padding: 0; font-size: 0.9rem; }
</style>
