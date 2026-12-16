<script lang="ts">
  import type { Grade } from '../../engine/curriculum';
  import { GRADES, PICKABLE, cycleOf, gradeOf } from '../../engine/curriculum';
  import { confirm, planOf, reject, setMode, setTier, toggleConcept, toggleSchoolConcept, type Plan, type Tier } from '../../engine/plan';
  import { applySuggestion, markReviewed, planReview, reviewDue, type PlanSuggestion } from '../../engine/planReview';
  import { INTERESTS, type Child } from '$lib/db';
  import type { Attempt } from '../../engine/types';
  import { concepts, subjects } from '$lib/content';
  import { PRIORITIES, isOn, isOptional, priorityOf, type Priority, type SubjectPrefs } from '../../engine/subjectPlan';
  import { t } from '$lib/i18n';
  import { cycleSubjects, syllabus } from '$lib/content/syllabus';
  import { coverage, itemsFor, subjectsForGrade } from '../../engine/syllabus';

  let { child, save, attempts = [] }: { child: Child; save: (values: Partial<Child>) => void; attempts?: Attempt[] } = $props();
  const plan = $derived(planOf(child));
  const grade = $derived(gradeOf(child));
  const officialSubjects = $derived(subjectsForGrade(cycleSubjects, grade));
  const officialCycle = $derived(cycleSubjects.find((c) => c.cycle === cycleOf(grade)));
  const syllabusOf = (subject: string) => itemsFor(syllabus.find((p) => p.subject === subject) ?? { subject, sources: {}, items: [] }, grade);
  const setSubject = (subject: string, change: { on?: boolean; priority?: Priority }) =>
    save({ subjects: { ...child.subjects, [subject]: { ...child.subjects?.[subject], ...change } } satisfies SubjectPrefs });
  const update = (next: Plan) => save({ plan: next });

  /** Bilan toutes les ~3 semaines : tout changement reste soumis à la confirmation du parent. */
  const due = $derived(reviewDue(plan, attempts, Date.now()));
  let reviewing = $state(false);
  let ignored = $state<string[]>([]);
  const suggestions = $derived(planReview(plan, attempts, concepts.edges, Date.now()).filter((s) => !ignored.includes(`${s.kind}:${s.conceptId}`)));
  const ignore = (s: PlanSuggestion) => (ignored = [...ignored, `${s.kind}:${s.conceptId}`]);
  const finish = () => {
    update(markReviewed(plan, Date.now()));
    reviewing = false;
    ignored = [];
  };
</script>

<h2>{t('plan.title')}</h2>
<div class="card">
  <p class="row">
    <label>{t('plan.grade')}
      <select value={grade} onchange={(e) => save({ grade: e.currentTarget.value as Grade })}>
        {#each GRADES.filter((x) => (PICKABLE as readonly string[]).includes(x) || x === grade) as g (g)}<option value={g}>{g}</option>{/each}
      </select>
    </label>
    <label>{t('plan.mode')}
      <select value={plan.mode} onchange={(e) => update(setMode(plan, e.currentTarget.value === 'custom' ? 'custom' : 'standard'))}>
        <option value="standard">{t('plan.standard')}</option>
        <option value="custom">{t('plan.custom')}</option>
      </select>
    </label>
  </p>
  <p class="small">{plan.mode === 'standard' ? t('plan.standard.hint') : t('plan.custom.hint')}</p>

  {#if plan.pending.length}
    <h3>{t('plan.pending')}</h3>
    <ul>
      {#each plan.pending as p (p.conceptId)}
        <li class="row">
          {t(`concept.${p.conceptId}`)}
          <button onclick={() => update(confirm(plan, p.conceptId))}>✅ {t('plan.accept')}</button>
          <button onclick={() => update(reject(plan, p.conceptId))}>✖ {t('plan.refuse')}</button>
        </li>
      {/each}
    </ul>
  {/if}

  {#if plan.mode === 'custom'}
    <div class="row">
      {#each concepts.concepts.filter((c) => !c.id.startsWith('zh.') || isOn(child.subjects, 'chinese')) as c (c.id)}
        <label><input type="checkbox" checked={plan.concepts.includes(c.id)} onchange={() => update(toggleConcept(plan, c.id))} /> {t(`concept.${c.id}`)} <span class="small">(C{c.grade ? cycleOf(c.grade) : '?'} · {c.grade})</span></label>
      {/each}
    </div>
  {/if}
</div>

<h2>{t('subjects.title')}</h2>
<div class="card">
  <p class="small">{t('subjects.hint')}</p>
  <ul class="plain">
    {#each subjects as s (s)}
      <li class="row">
        <label><input type="checkbox" checked={isOn(child.subjects, s)} onchange={(e) => setSubject(s, { on: e.currentTarget.checked })} /> {t(`subject.${s}`)}</label>
        {#if isOptional(s)}<span class="small">{t('subjects.optional')}</span>{/if}
        <select value={priorityOf(child.subjects, s)} disabled={!isOn(child.subjects, s)} onchange={(e) => setSubject(s, { priority: e.currentTarget.value as Priority })} aria-label={t('subjects.priority')}>
          {#each PRIORITIES as p (p)}<option value={p}>{t(`subjects.priority.${p}`)}</option>{/each}
        </select>
      </li>
    {/each}
  </ul>
</div>

<h2>{t('interest.title')}</h2>
<p class="row card">
  <button class:selected={!child.interest} onclick={() => save({ interest: undefined })}>{t('interest.none')}</button>
  {#each INTERESTS as i (i)}<button class:selected={child.interest === i} onclick={() => save({ interest: i })}>{t(`interest.${i}`)}</button>{/each}
</p>

<details class="card">
  <summary><strong>{t('school.title')}</strong></summary>
  <p class="small">{t('school.hint')}</p>
  <label>{t('school.tier')}
    <select value={plan.school?.tier ?? 'sync'} disabled={!plan.school} onchange={(e) => update(setTier(plan, e.currentTarget.value as Tier))}>
      <option value="preview">{t('school.preview')}</option>
      <option value="sync">{t('school.sync')}</option>
      <option value="review">{t('school.review')}</option>
    </select>
  </label>
  <div class="row">
    {#each concepts.concepts.filter((c) => c.id.match(/^(geo|eveil|calc)\./)) as c (c.id)}
      <label><input type="checkbox" checked={plan.school?.concepts.includes(c.id) ?? false} onchange={() => update(toggleSchoolConcept(plan, c.id))} /> {t(`concept.${c.id}`)}</label>
    {/each}
  </div>
</details>

<details class="card">
  <summary><strong>{t('review.title')}</strong></summary>
  {#if due && !reviewing}<p class="notice">{t('review.due', { name: child.displayName })}</p>{/if}
  {#if !reviewing}
    <button onclick={() => (reviewing = true)}>{t('review.start')}</button>
  {:else}
    {#if suggestions.length === 0}<p>{t('review.empty')}</p>{/if}
    <ul>
      {#each suggestions as s (s.kind + s.conceptId)}
        <li class="row">
          {t(`review.${s.kind}`, { name: t(`concept.${s.conceptId}`), from: s.from ? t(`concept.${s.from}`) : '' })}
          {#if s.kind !== 'reinforce'}<button onclick={() => update(applySuggestion(plan, s))}>✅ {t('review.accept')}</button>{/if}
          <button onclick={() => ignore(s)}>✖ {t('review.ignore')}</button>
        </li>
      {/each}
    </ul>
    <button class="primary" onclick={finish}>{t('review.done')}</button>
  {/if}
</details>

<details class="card">
  <summary><strong>{t('syllabus.title', { grade })}</strong></summary>
  <p class="small">{t('syllabus.hint', { cycle: cycleOf(grade) })} <a href={officialCycle?.source} target="_blank" rel="noopener">{t('syllabus.source')}</a></p>
  {#each officialSubjects as s (s.id)}
    {@const items = syllabusOf(s.id)}
    {@const cov = coverage(items)}
    <details>
      <summary>{s.label} <span class="small">{s.appSubject ? '✅' : t('syllabus.soon')}{items.length ? ` · ${t('syllabus.count', { n: cov.covered, total: cov.total })}` : ''}</span></summary>
      {#if items.length}
        <ul class="small">
          {#each items as i (i.id)}<li>{i.concept ? '✅' : '▫️'} {i.label}{i.unverified ? ` (${t('syllabus.unverified')})` : ''}</li>{/each}
        </ul>
      {/if}
    </details>
  {/each}
</details>

<p class="small">🎤 {t('repeat.privacy')}</p>
