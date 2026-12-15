<script lang="ts">
  import { weeklyReport, suggestions } from '../../engine/report';
  import { MIN_FOR_PERCENT } from '../../engine/subjectReport';
  import type { Attempt } from '../../engine/types';
  import type { Session } from '$lib/db';
  import { t } from '$lib/i18n';

  let { attempts, sessions, goal }: { attempts: Attempt[]; sessions: Session[]; goal: number } = $props();
  const report = $derived(weeklyReport(attempts, sessions, Date.now()));
  const next = $derived(suggestions(report, goal));
  const enough = $derived(report.attempts >= MIN_FOR_PERCENT);
  /** Une séance courte compte au moins 1 min : « 0 min » avec des réponses n'aurait pas de sens. */
  const minutes = $derived(report.attempts > 0 ? Math.max(1, report.minutes) : 0);
  const percent = (v: number | null) => (v === null ? '–' : `${Math.round(v * 100)} %`);
  const name = (id: string) => t(`concept.${id}`);
  const peak = $derived(Math.max(1, ...report.days.map((d) => d.minutes)));
</script>

<section class="card report">
  <h2>{t('report.title')}</h2>
  {#if report.attempts === 0}
    <p>{t('report.none')}</p>
  {:else}
    <p>{t(enough ? 'report.summary' : 'report.summary.few', { min: minutes, days: report.activeDays, n: report.attempts, rate: percent(report.accuracy) })}</p>
    {#if enough && report.before !== null}<p class="small">{t('report.before', { rate: percent(report.before) })}</p>{/if}
    <div class="row" style="align-items:flex-end; gap:0.4rem" aria-hidden="true">
      {#each report.days as d (d.day)}
        <span style="display:inline-block; width:2rem; text-align:center; font-size:0.75rem">
          <span style="display:block; background:#2e86ab; height:{Math.max(2, (d.minutes / peak) * 60)}px"></span>{d.minutes}′<br />{d.day.slice(8)}
        </span>
      {/each}
    </div>
    {#if enough}<p>{t('report.causes', report.causes)}</p>{/if}
    {#if report.progress.length}<p>📈 <b>{t('report.progress')}</b> : {report.progress.map(name).join(', ')}</p>{/if}
    {#if report.focus.length}<p>🔁 <b>{t('report.focus')}</b> : {report.focus.map(name).join(', ')}</p>{/if}
    <h3>{t('report.next')}</h3>
    <ul>
      {#each next as s (s.key + ('conceptId' in s ? s.conceptId : ''))}
        <li>{s.key === 'focus' ? t('report.next.focus', { name: name(s.conceptId) }) : s.key === 'days' ? t('report.next.days', { n: s.n }) : s.key === 'goal' ? t('report.next.goal', { goal }) : t('report.next.ok')}</li>
      {/each}
    </ul>
    <button class="noprint" onclick={() => window.print()}>🖨️ {t('report.print')}</button>
  {/if}
</section>
