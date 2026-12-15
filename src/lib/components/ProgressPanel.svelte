<script lang="ts">
  import Pose from './Pose.svelte';
  /** Évolution et bilan par matière : montre au parent ce qui va bien, ce qui est à retravailler, et si les erreurs diminuent. */
  import { MIN_FOR_PERCENT, change, dailyStats, subjectStats } from '../../engine/subjectReport';
  import type { Attempt } from '../../engine/types';
  import { SUBJECT_ICON, subjectOf } from '$lib/subjectOf';
  import { t } from '$lib/i18n';

  let { attempts }: { attempts: Attempt[] } = $props();
  let days = $state(14);
  const now = Date.now();
  const stats = $derived(dailyStats(attempts, days, now));
  const diff = $derived(change(stats));
  const subjects = $derived(subjectStats(attempts, subjectOf, now).sort((a, b) => a.accuracy - b.accuracy));
  const enough = $derived(attempts.length >= MIN_FOR_PERCENT);
  const peak = $derived(Math.max(1, ...stats.map((d) => d.attempts)));
  const pct = (v: number | null) => (v === null ? '–' : `${Math.round(v * 100)} %`);
  const num = (v: number | null) => (v === null ? '–' : v.toFixed(1));
  const name = (id: string) => t(`concept.${id}`);
  const short = (day: string) => day.slice(8) + '/' + day.slice(5, 7);
  /** Verdict en une phrase pour le parent. */
  const verdict = $derived.by(() => {
    const { before, after } = diff;
    if (!enough) return 'none';
    if (before.wrongPerDay === null || after.wrongPerDay === null) return 'none';
    if (after.wrongPerDay < before.wrongPerDay - 0.3) return 'better';
    if (after.wrongPerDay > before.wrongPerDay + 0.3) return 'worse';
    return 'same';
  });
  const color = (v: number) => (v >= 0.8 ? '#2fa05b' : v >= 0.6 ? '#e0a800' : '#d6453d');
</script>

<section class="card">
  <h2>📈 {t('prog.title')} <Pose pose="parent-progress" size={64} /></h2>
  <p class="row">
    {#each [14, 30] as d (d)}<button class:selected={days === d} onclick={() => (days = d)}>{t('prog.days', { n: d })}</button>{/each}
  </p>
  {#if attempts.length === 0}
    <p>{t('prog.none')}</p>
  {:else}
    <p class="verdict {verdict}"><strong>{t(`prog.verdict.${verdict}`)}</strong></p>
    {#if enough}
      {#if diff.before.wrongPerDay !== null && diff.after.wrongPerDay !== null}
        <p>{t('prog.wrongPerDay', { a: num(diff.before.wrongPerDay), b: num(diff.after.wrongPerDay) })}<br />{t('prog.accuracy', { a: pct(diff.before.accuracy), b: pct(diff.after.accuracy) })}</p>
      {:else}
        <p>{t('prog.accuracyNow', { a: pct(diff.after.accuracy ?? diff.before.accuracy) })}</p>
      {/if}
    {:else}
      <p class="small">{t('prog.fewTotal', { n: attempts.length, min: MIN_FOR_PERCENT })}</p>
    {/if}
    <svg viewBox="0 0 {stats.length * 14} 70" class="chart" role="img" aria-label={t('prog.chart')}>
      {#each stats as d, i (d.day)}
        {@const h = (d.attempts / peak) * 54}
        {@const w = (d.wrong / peak) * 54}
        <rect x={i * 14 + 2} y={58 - h} width="10" height={h - w} fill="#7fd09a" />
        <rect x={i * 14 + 2} y={58 - w} width="10" height={w} fill="#e5645c" />
      {/each}
      <text x="0" y="68" font-size="6">{short(stats[0].day)}</text>
      <text x={stats.length * 14} y="68" font-size="6" text-anchor="end">{short(stats[stats.length - 1].day)}</text>
    </svg>
    <p class="small"><span style="color:#2fa05b">■</span> {t('prog.right')} · <span style="color:#d6453d">■</span> {t('prog.wrong')}</p>
  {/if}
</section>

{#if subjects.length}
  <h2>{t('prog.bySubject')}</h2>
  <p class="row legend"><Pose pose="parent-strong" size={56} /> ✅ {t('prog.strong')} <Pose pose="parent-improve" size={56} /> 🎯 {t('prog.weak')}</p>
  <div class="subjects">
    {#each subjects as s (s.subject)}
      <section class="card subject">
        <h3>{SUBJECT_ICON[s.subject] ?? '📚'} {t(`subject.${s.subject}`)} <span class="small">· {t('prog.tries', { n: s.attempts })}</span></h3>
        {#if s.attempts >= MIN_FOR_PERCENT}
          <div class="bar" aria-label={pct(s.accuracy)}><i style="width:{Math.round(s.accuracy * 100)}%; background:{color(s.accuracy)}"></i></div>
          <p>
            <strong style="color:{color(s.accuracy)}">{pct(s.accuracy)}</strong>
            {#if s.recent !== null && s.earlier !== null}
              · {t('prog.vs', { a: pct(s.earlier), b: pct(s.recent) })} {s.recent > s.earlier + 0.05 ? '▲' : s.recent < s.earlier - 0.05 ? '▼' : '＝'}
            {/if}
          </p>
        {:else}
          <p class="small">{t('prog.fewSubject', { min: MIN_FOR_PERCENT })}</p>
        {/if}
        {#if s.strong.length}<p>✅ <strong>{t('prog.strong')}</strong> : {#each s.strong as c (c.conceptId)}<span class="chip good">{name(c.conceptId)} {pct(c.accuracy)}</span>{/each}</p>{/if}
        {#if s.weak.length}<p>🎯 <strong>{t('prog.weak')}</strong> : {#each s.weak as c (c.conceptId)}<span class="chip bad">{name(c.conceptId)} {pct(c.accuracy)}</span>{/each}</p>{/if}
        {#if !s.strong.length && !s.weak.length}<p class="small">{t(s.concepts.some((c) => c.attempts >= 3) ? 'prog.middle' : 'prog.few')}</p>{/if}
      </section>
    {/each}
  </div>
{/if}

<style>
  .legend { align-items: center; gap: 0.4rem; }
  .chart { width: 100%; max-width: 38rem; height: auto; }
  .verdict { font-size: 1.15rem; margin: 0.4rem 0; }
  .verdict.better { color: #2fa05b; }
  .verdict.worse { color: #d6453d; }
  .subjects { display: grid; grid-template-columns: repeat(auto-fit, minmax(17rem, 1fr)); gap: 0.8rem; }
  .subject h3 { margin: 0 0 0.3rem; }
  .bar { background: #e8edf5; border-radius: 0.5rem; height: 0.8rem; overflow: hidden; }
  .bar i { display: block; height: 100%; }
  .chip { display: inline-block; margin: 0.15rem 0.25rem 0.15rem 0; padding: 0.1rem 0.55rem; border-radius: 1rem; font-size: 0.9rem; }
  .chip.good { background: #def5e6; }
  .chip.bad { background: #fde3e1; }
  button.selected { outline: 3px solid #2ea8e0; }
</style>
