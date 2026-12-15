<script lang="ts">
  /** Indication visible pendant le téléchargement des questions, avec un bouton pour réessayer si le réseau a échoué. */
  import { t } from '$lib/i18n';
  import Pose from './Pose.svelte';
  import { packStatus } from '$lib/content/packs.svelte';

  let { onretry }: { onretry: () => void } = $props();
  // Deux échecs de suite : le navigateur garde peut-être l'échec en mémoire, on recharge la page.
  const retry = () => (packStatus.failures >= 2 ? location.reload() : onretry());
</script>

{#if packStatus.error}
  <div class="card pack" role="alert">
    <Pose pose="offline" size={120} />
    <p>{t('packs.error')}</p>
    <button class="primary" onclick={retry}>🔄 {t('packs.retry')}</button>
  </div>
{:else if packStatus.loading > 0}
  <div class="card pack" role="status">
    <Pose pose="loading" size={120} />
    <p><strong>⏬ {t('packs.loading')}</strong></p>
    <p class="small">{t('packs.wait')}</p>
  </div>
{/if}

<style>
  .pack { text-align: center; margin: 1rem auto; max-width: 28rem; }
</style>
