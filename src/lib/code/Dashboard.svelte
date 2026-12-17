<script lang="ts">
  import { DAILY_GOAL, dailyBest, dailyPlan, dailyStreak, mistakeBook, readiness, READY_COUNT, themeMastery, weakestTheme, type CodePack, type Lang, type Progress } from './engine';
  import type { Key } from './strings';

  let { progress, pack, lang, t, onreview, onweak, onDaily, onDate }: {
    progress: Progress;
    pack: CodePack;
    lang: Lang;
    t: (k: Key, v?: Record<string, string | number>) => string;
    onreview: () => void;
    onweak: (theme: string, title: string) => void;
    onDaily: (n: number) => void;
    onDate: (date: string | undefined) => void;
  } = $props();

  const plan = $derived(dailyPlan(pack.questions, progress, progress.examDate));
  const streak = $derived(dailyStreak(progress));
  const days = $derived(dailyBest(progress).slice(-14));
  const total = $derived(pack.exam.total);
  const ready = $derived(readiness(progress));
  const book = $derived(mistakeBook(pack.questions, progress));
  const dueNow = $derived(book.filter((b) => b.due).length);
  const weak = $derived(weakestTheme(progress, pack.questions, pack.themes));
  const often = $derived(book.slice().sort((a, b) => b.s.w - a.s.w).slice(0, 3));
  const mistakeByTheme = $derived(pack.themes.map((th) => ({ th, n: book.filter((b) => b.q.theme === th.id).length })).filter((x) => x.n));
  // Courbe : x réparti sur les jours passés, y de 0 à total.
  const W = 320, H = 150, L = 28, B = 22, T = 8;
  const x = (i: number) => (days.length < 2 ? (L + W) / 2 : L + (i * (W - L - 8)) / (days.length - 1));
  const y = (v: number) => T + (1 - v / total) * (H - T - B);
</script>

<section class="panel">
  <h2>{t('daily')}</h2>
  {#if plan.days !== undefined}
    <p><strong>{plan.days === 0 ? t('countdownToday') : t('countdown', { d: plan.days })}</strong></p>
    <p class="small">{t('plan', { n: plan.perDay, u: plan.unseen, m: plan.mistakes })}</p>
  {:else}
    <p class="small">{t('examDateHelp')}</p>
  {/if}
  <p class="small">{streak.doneToday ? t('dailyDone') : t('dailyProgress', { t: streak.today, g: DAILY_GOAL })}{#if streak.streak} · {t('streak', { n: streak.streak })}{/if}</p>
  <p class="row"><button class="primary" onclick={() => onDaily(plan.perDay)}>{t('dailyGo', { n: plan.perDay })}</button></p>
  <label class="date">{t('examDate')} <input type="date" value={progress.examDate ?? ''} onchange={(e) => onDate(e.currentTarget.value || undefined)} /></label>
  {#if progress.examDate}<button class="link" onclick={() => onDate(undefined)}>{t('clearDate')}</button>{/if}
</section>

<section class="panel">
  <h2>{t('dashboard')}</h2>
  <p class={ready.ready ? 'ok' : 'small'} role="status">
    <strong>{ready.ready ? t('readyYes', { n: READY_COUNT }) : t('readyNo', { n: READY_COUNT, k: Math.min(ready.streak, READY_COUNT) })}</strong>
  </p>
  <h3>{t('curve')}</h3>
  {#if days.length}
    <svg viewBox="0 0 {W} {H}" role="img" aria-label={t('curve')}>
      {#each [0, total / 2, total] as g (g)}
        <line x1={L} x2={W - 8} y1={y(g)} y2={y(g)} class="grid" /><text x={L - 4} y={y(g) + 4} class="tick" text-anchor="end">{g}</text>
      {/each}
      <line x1={L} x2={W - 8} y1={y(pack.exam.pass)} y2={y(pack.exam.pass)} class="pass" />
      <text x={L + 3} y={y(pack.exam.pass) + 10} class="tick">{t('passLine', { p: pack.exam.pass })}</text>
      <polyline class="line" points={days.map((d, i) => `${x(i)},${y(d.score)}`).join(' ')} />
      {#each days as d, i (d.day)}
        <circle cx={x(i)} cy={y(d.score)} r="4" class="dot" class:fail={d.score < pack.exam.pass}><title>{d.day} : {d.score}/{total}</title></circle>
        {#if i === 0 || i === days.length - 1}<text x={x(i)} y={H - 6} class="tick" text-anchor={i === 0 ? 'start' : 'end'}>{d.day.slice(5)}</text>{/if}
      {/each}
    </svg>
  {:else}
    <p class="small">{t('noExam')}</p>
  {/if}
  <h3>{t('byTheme')}</h3>
  <ul class="bars">
    {#each pack.themes as th, n (th.id)}
      {@const m = themeMastery(progress, pack.questions, th.id)}
      {#if m.total}
        <li><span class="lbl">{n + 1}. {th.name[lang]}</span><span class="track" role="img" aria-label="{m.pct} %"><span class="fill" class:low={m.pct < 60} style="width:{m.pct}%"></span></span><span class="pct">{m.tried ? `${m.pct} %` : '–'}</span></li>
      {/if}
    {/each}
  </ul>
</section>

<section class="panel">
  <h2>{t('mistakes')}</h2>
  {#if book.length}
    <p>{t('mistakesText', { n: book.length, d: dueNow })}</p>
    <p class="row"><button class="primary" onclick={onreview}>{t('reviewMistakes')}</button></p>
    {#if mistakeByTheme.length}
      <h3>{t('byThemeMistakes')}</h3>
      <p class="small">{mistakeByTheme.map((x) => `${x.th.name[lang]} (${x.n})`).join(' · ')}</p>
    {/if}
    <h3>{t('often')}</h3>
    <ul class="plain">{#each often as b (b.q.id)}<li>{b.q.q[lang]} <small>— {t('missedTimes', { n: b.s.w })}</small></li>{/each}</ul>
  {:else}
    <p class="small">{t('mistakesEmpty')}</p>
  {/if}
  {#if weak}
    <h3>{t('weak')}</h3>
    <p class="small">{t('weakText', { t: weak.name[lang] })}</p>
    <p class="row"><button class="primary" onclick={() => onweak(weak.id, weak.name[lang])}>{t('weak')}</button></p>
  {/if}
</section>

<style>
  svg { width: 100%; max-width: 28rem; height: auto; }
  .grid { stroke: #e4e7eb; stroke-width: 1; }
  .pass { stroke: #1a8a4a; stroke-width: 1.5; stroke-dasharray: 4 3; }
  .tick { font-size: 9px; fill: #52606d; }
  .line { fill: none; stroke: #1b3a5c; stroke-width: 2; }
  .dot { fill: #1b3a5c; stroke: #fff; stroke-width: 1.5; }
  .dot.fail { fill: #c0392b; }
  ul.bars, ul.plain { list-style: none; padding: 0; margin: 0; }
  ul.bars li { display: grid; grid-template-columns: minmax(0, 1.2fr) 1fr 3rem; gap: 0.5rem; align-items: center; padding: 0.25rem 0; font-size: 0.92rem; }
  .track { background: #e4e7eb; border-radius: 0.4rem; height: 0.7rem; overflow: hidden; display: block; }
  .fill { display: block; height: 100%; background: #1a8a4a; }
  .fill.low { background: #d98324; }
  .pct { text-align: right; font-variant-numeric: tabular-nums; }
  .lbl { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  ul.plain li { padding: 0.25rem 0; border-bottom: 1px solid #e4e7eb; }
  label.date { display: inline-flex; gap: 0.5rem; align-items: center; font-weight: 600; margin-right: 0.6rem; }
  label.date input { font: inherit; padding: 0.3rem 0.5rem; border: 1px solid #9aa5b1; border-radius: 0.5rem; }
  button.link { background: none; border: 0; box-shadow: none; color: #52606d; text-decoration: underline; font-size: 0.9rem; }
  .ok { color: #1a8a4a; }
  .small { font-size: 0.9rem; color: #52606d; }
  .row { margin: 0.6rem 0; }
  button.primary { background: #1b3a5c; color: #fff; border-radius: 0.5rem; border: 0; padding: 0.6rem 1.2rem; font-size: 1rem; min-height: 2.8rem; box-shadow: none; }
</style>
