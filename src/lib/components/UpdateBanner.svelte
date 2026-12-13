<script lang="ts">
  import { onMount } from 'svelte';
  import { afterNavigate } from '$app/navigation';
  import { t } from '$lib/i18n';

  let waiting = $state<ServiceWorker | null>(null);

  let busy = $state(false);
  let registration: ServiceWorkerRegistration | undefined;

  /** La version repérée a pu être remplacée depuis : on redemande toujours celle qui attend. */
  async function apply() {
    busy = true;
    const worker = (await navigator.serviceWorker.getRegistration())?.waiting;
    if (!worker) return location.reload();
    worker.addEventListener('statechange', () => worker.state === 'activated' && location.reload());
    worker.postMessage('update');
    // Filet de sécurité : le bouton ne doit jamais rester sans effet.
    setTimeout(() => location.reload(), 8000);
  }
  const check = () => document.visibilityState === 'visible' && registration?.update().catch(() => {});
  // Une application installée reste ouverte longtemps : on vérifie à chaque page et toutes les 15 minutes.
  afterNavigate(() => {
    check();
  });

  onMount(() => {
    const sw = navigator.serviceWorker;
    if (!sw) return;
    // Le tout premier contrôle n'est pas une mise à jour : pas de rechargement.
    let controlled = !!sw.controller;
    // Quand la nouvelle version prend la main, chaque page ouverte se recharge pour rester cohérente.
    const onChange = () => (controlled ? location.reload() : (controlled = true));

    sw.addEventListener('controllerchange', onChange);
    document.addEventListener('visibilitychange', check);
    const timer = setInterval(check, 15 * 60_000);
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
      clearInterval(timer);
      sw.removeEventListener('controllerchange', onChange);
      document.removeEventListener('visibilitychange', check);
    };
  });
</script>

<!-- Disponible sur toutes les pages, exercices compris : les réponses déjà données sont enregistrées. -->
{#if waiting}
  <p class="update noprint" role="status">
    <button class="primary" disabled={busy} onclick={apply}>{busy ? `⏳ ${t('update.busy')}` : `✨ ${t('update.ready')} · ${t('update.apply')}`}</button>
  </p>
{/if}

<style>
  .update { position: fixed; right: 0.75rem; bottom: 0.75rem; z-index: 20; margin: 0; max-width: calc(100vw - 1.5rem); }
</style>
