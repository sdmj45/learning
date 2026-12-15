<script lang="ts">
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { answerQuestion, diagnosticResult, nextQuestion, startDiagnostic, type Diagnostic } from '../../../../engine/diagnostic';
  import { gradeOf } from '../../../../engine/curriculum';
  import type { ExerciseInstance, Unit } from '../../../../engine/types';
  import Figure from '$lib/components/Figure.svelte';
  import ShapeIcon from '$lib/components/ShapeIcon.svelte';
  import { db, type Child } from '$lib/db';
  import { buildLadders, probe } from '$lib/diagnostic';
  import { t } from '$lib/i18n';
  import { parseNumber, validate, view } from '../../../../modules';

  let child = $state<Child>();
  let diag = $state.raw<Diagnostic>();
  let current = $state.raw<{ ladderId: string; exercise: ExerciseInstance }>();
  let answer = $state('');
  let unit = $state<Unit>();
  let finished = $state(false);
  let seed = Date.now() % 100_000;

  onMount(async () => {
    const found = await db.children.get(page.params.id!);
    if (!found) return goto('/');
    child = found;
    diag = startDiagnostic(buildLadders(gradeOf(found)));
    ask();
  });

  function ask() {
    const q = diag && nextQuestion(diag);
    if (!q) return void finish();
    current = { ladderId: q.ladderId, exercise: probe(q.conceptId, seed++).exercise };
    answer = '';
    unit = undefined;
  }

  const v = $derived(current && view(current.exercise));
  const canSend = $derived(!!v && (v.choices ? answer !== '' : !Number.isNaN(parseNumber(answer)) && !!unit));

  function send() {
    if (!diag || !current || !canSend) return;
    // Seul le validateur déterministe juge ; une erreur compte comme « pas encore acquis ».
    const ok = validate(current.exercise, answer, unit).correct;
    diag = answerQuestion(diag, current.ladderId, ok);
    ask();
  }

  async function finish() {
    if (!diag || !child || finished) return;
    finished = true;
    current = undefined;
    const { known, unknown } = diagnosticResult(diag);
    const at = Date.now();
    const rows = [...known.map((c) => [c, true] as const), ...unknown.map((c) => [c, false] as const)];
    await db.baselines.bulkPut(rows.map(([conceptId, k]) => ({ id: `${child!.id}:${conceptId}`, childId: child!.id, conceptId, known: k, at })));
  }
</script>

<p><a class="button" href="/enfant/{page.params.id}">← {t('back')}</a></p>
<h1>{t('diag.title')}</h1>
{#if finished}
  <p class="card">🎉 {t('diag.done')}</p>
  <p><a class="button" href="/enfant/{page.params.id}">{t('back')}</a></p>
{:else if current && v && diag}
  <progress max={diag.budget} value={diag.asked} style="width:14rem"></progress>
  <h2>{t(v.promptKey, v.params)}</h2>
  {#if v.pic}<p style="font-size:4rem">{v.pic}</p>{/if}
  {#if v.figure}<div class="figure"><Figure figure={v.figure} /></div>{/if}
  {#if v.apples}<p style="font-size:3.5rem">{'🍎'.repeat(v.apples)}</p>{/if}
  {#if v.choices}
    <div class="row">
      {#each v.choices as c (c.id)}
        <button class:selected={answer === c.id} onclick={() => (answer = c.id)}>
          {#if c.shape}<ShapeIcon shape={c.shape} color={c.color!} />
          {:else if c.apples}<span style="font-size:2.6rem">{'🍎'.repeat(c.apples)}</span>
          {:else if c.rect}<span>{c.label}</span>
          {:else}<span style="font-size:2rem">{t(c.label!)}</span>{/if}
        </button>
      {/each}
    </div>
  {:else}
    <p class="row">
      <input inputmode="decimal" bind:value={answer} size="6" aria-label="Réponse" />
      {#each v.units! as u (u)}<button class:selected={unit === u} onclick={() => (unit = u)}>{u}</button>{/each}
    </p>
  {/if}
  <p><button class="button" disabled={!canSend} onclick={send}>{t('diag.next')}</button></p>
{/if}
