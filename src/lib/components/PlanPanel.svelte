<script lang="ts">
  import type { Grade } from '../../engine/curriculum';
  import { GRADES, cycleOf, gradeOf } from '../../engine/curriculum';
  import { confirm, planOf, reject, setMode, setTier, toggleConcept, toggleSchoolConcept, type Plan, type Tier } from '../../engine/plan';
  import type { Child } from '$lib/db';
  import { concepts } from '$lib/content';
  import { t } from '$lib/i18n';

  let { child, save }: { child: Child; save: (values: Partial<Child>) => void } = $props();
  const plan = $derived(planOf(child));
  const grade = $derived(gradeOf(child));
  const update = (next: Plan) => save({ plan: next });
</script>

<h2>{t('plan.title')}</h2>
<div class="card">
  <p class="row">
    <label>{t('plan.grade')}
      <select value={grade} onchange={(e) => save({ grade: e.currentTarget.value as Grade })}>
        {#each GRADES as g (g)}<option value={g}>{g}</option>{/each}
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
      {#each concepts.concepts as c (c.id)}
        <label><input type="checkbox" checked={plan.concepts.includes(c.id)} onchange={() => update(toggleConcept(plan, c.id))} /> {t(`concept.${c.id}`)} <span class="small">(C{c.grade ? cycleOf(c.grade) : '?'} · {c.grade})</span></label>
      {/each}
    </div>
  {/if}
</div>

<h2>{t('school.title')}</h2>
<div class="card">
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
</div>
