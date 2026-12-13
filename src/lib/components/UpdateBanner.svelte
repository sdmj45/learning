<script lang="ts">
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import { t } from '$lib/i18n';

  let waiting = $state<ServiceWorker | null>(null);

  onMount(() => {
    const sw = navigator.serviceWorker;
    if (!sw) return;
    let registration: ServiceWorkerRegistration | undefined;
    // Le tout premier contrôle n'est pas une mise à jour : pas de rechargement.
    let controlled = !!sw.controller;
    // Quand la nouvelle version prend la main, chaque page ouverte se recharge pour rester cohérente.
    const onChange = () => (controlled ? location.reload() : (controlled = true));
    const check = () => document.visibilityState === 'visible' && registration?.update().catch(() => {});

    sw.addEventListener('controllerchange', onChange);
    document.addEventListener('visibilitychange', check);
    sw.ready.then((r) => {
      registration = r;
      if (r.waiting) waiting = r.waiting;
      const watch = (worker: ServiceWorker | null) =>
        worker?.addEventListener('statechange', () => {
          if (worker.state === 'installed' && sw.controller) waiting = worker;
        });
      watch(r.installing);
      r.addEventListener('updatefound', () => watch(r.installing));
      check();
    });
    return () => {
      sw.removeEventListener('controllerchange', onChange);
      document.removeEventListener('visibilitychange', check);
    };
  });
</script>

<!-- Jamais pendant un exercice : on ne propose la mise à jour qu'en dehors des questions. -->
{#if waiting && !page.params.activity}
  <p class="notice row noprint" role="status">
    <span>✨ {t('update.ready')}</span>
    <button class="primary" onclick={() => waiting?.postMessage('update')}>{t('update.apply')}</button>
  </p>
{/if}
