<script lang="ts">
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import { mistakeBook, type Mistake } from '../../../../engine/errors';
  import { childAttempts } from '$lib/db';
  import { t } from '$lib/i18n';
  import Pose from '$lib/components/Pose.svelte';

  let book = $state.raw<Mistake[]>([]);
  onMount(async () => (book = mistakeBook(await childAttempts(page.params.id!)).filter((m) => !m.resolved)));
</script>

<p><a class="button" href="/enfant/{page.params.id}">← {t('back')}</a></p>
<h1>📒 {t('mistakes.title')}</h1>
{#if book.length === 0}
  <div class="card" style="text-align:center"><Pose pose="empty-state" size={200} /><p>{t('mistakes.empty')}</p></div>
{:else}
  <div class="grid">
    {#each book as m (m.instanceId)}
      <a class="card" href="/enfant/{page.params.id}/{m.activityId}?redo={m.instanceId}">
        <strong>{t(`concept.${m.conceptId}`)}</strong>
        <div class="small">{t(`cause.${m.category}`)}</div>
        <div>▶ {t('mistakes.redo')}</div>
      </a>
    {/each}
  </div>
{/if}
