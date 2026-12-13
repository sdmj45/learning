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
    <button disabled={busy} onclick={apply}>
      <span class="gift" aria-hidden="true">{busy ? '⏳' : '🎁'}</span>
      <span>
        {#if busy}{t('update.busy')}{:else}<b>{t('update.apply')}</b><br /><small>{t('update.ready')}</small>{/if}
      </span>
    </button>
  </p>
{/if}

<style>
  /* Au milieu, en bas, en couleur vive : difficile à manquer. */
  .update { position: fixed; left: 0; right: 0; bottom: 1rem; z-index: 40; margin: 0; display: flex; justify-content: center; pointer-events: none; }
  button { pointer-events: auto; max-width: calc(100vw - 1.5rem); gap: 0.8rem; padding: 0.7rem 1.8rem; font-size: 1.5rem; line-height: 1.3; color: #fff; text-shadow: 0 2px 0 rgb(0 0 0 / 0.25); background: linear-gradient(180deg, #ff9f43, #ff4f7b); border: 5px solid #ffe066; box-shadow: 0 8px 0 #c92a5b, 0 0 0 8px rgb(255 224 102 / 0.45), 0 14px 30px rgb(0 0 0 / 0.3); animation: call 1.4s ease-in-out infinite; }
  button:disabled { opacity: 1; animation: none; }
  small { font-size: 0.9rem; }
  .gift { font-size: 2.6rem; animation: shake-gift 1.4s ease-in-out infinite; }
  @keyframes call { 50% { transform: scale(1.08); } }
  @keyframes shake-gift { 10%, 30% { transform: rotate(-18deg); } 20%, 40% { transform: rotate(18deg); } 50% { transform: rotate(0); } }
  /* Sur téléphone, au-dessus du compte à rebours. */
  @media (max-width: 40rem) { .update { bottom: 7rem; } }
</style>
