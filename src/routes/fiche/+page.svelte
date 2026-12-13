<script lang="ts">
  import { page } from '$app/state';
  import { missions } from '$lib/content';
  import { t } from '$lib/i18n';

  const mission = $derived(missions.find((m) => m.id === page.url.searchParams.get('m')));
</script>

<p class="noprint"><button onclick={() => history.back()}>← {t('back')}</button></p>

{#if mission}
  <h1>{mission.emoji} {t(`card.${mission.id}.title`)}</h1>
  <p class="notice">{t(`card.${mission.id}.need`)}</p>
  <ol class="card {mission.subject}" style="padding-left:2.5rem">
    {#each [1, 2, 3, 4, 5] as i (i)}<li style="margin:0.6rem 0">{t(`card.${mission.id}.${i}`)}</li>{/each}
  </ol>
  <button class="primary noprint" onclick={() => print()}>{t('card.print')}</button>
{:else}
  <h1>{t('missions.title')}</h1>
  <div class="grid">
    {#each missions as m (m.id)}
      <a class="card tile {m.subject}" href="/fiche?m={m.id}">
        <span class="big">{m.emoji}</span>
        <strong>{t(`card.${m.id}.title`)}</strong>
      </a>
    {/each}
  </div>
{/if}
