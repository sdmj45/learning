<script lang="ts">
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import { mistakeBook, type Mistake } from '../../../../engine/errors';
  import { childAttempts } from '$lib/db';
  import { t } from '$lib/i18n';

  let book = $state.raw<Mistake[]>([]);
  onMount(async () => (book = mistakeBook(await childAttempts(page.params.id!)).filter((m) => !m.resolved)));
</script>

<p><a href="/enfant/{page.params.id}">← {t('back')}</a></p>
<h1>📒 {t('mistakes.title')}</h1>
{#if book.length === 0}
  <p class="card">{t('mistakes.empty')}</p>
{:else}
  <div class="grid">
    {#each book as m (m.instanceId)}
      <a class="card" href="/enfant/{page.params.id}/{m.activityId}">
        <strong>{t(`concept.${m.conceptId}`)}</strong>
        <div class="small">{t(`cause.${m.category}`)}</div>
        <div>▶ {t('mistakes.practise')}</div>
      </a>
    {/each}
  </div>
{/if}
