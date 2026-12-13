<script lang="ts">
  import { t } from '$lib/i18n';
</script>

<p class="noprint"><button onclick={() => history.back()}>← {t('back')}</button></p>
<h1>{t('card.title')}</h1>
<p>{t('card.need')}</p>
<ol>
  {#each [1, 2, 3, 4, 5] as i (i)}<li>{t(`card.${i}`)}</li>{/each}
</ol>
<button class="primary noprint" onclick={() => print()}>{t('card.print')}</button>
