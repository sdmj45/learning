<script lang="ts">
  /** « Partager Couyaya » : partage du système si disponible, sinon liens simples (aucun script tiers). */
  import { SHARE_TEXT, SHARE_TITLE, shareLinks } from '$lib/share';
  import { onMount } from 'svelte';
  let origin = $state('https://learn.couyaya.com');
  const links = $derived(shareLinks(origin));
  let native = $state(false);
  let copied = $state(false);
  let more = $state(true);
  onMount(() => {
    origin = location.origin;
    native = 'share' in navigator;
    more = !native;
  });

  async function system() {
    try {
      await navigator.share({ title: SHARE_TITLE, text: SHARE_TEXT, url: links.url });
    } catch (e) {
      // Annulé par l'utilisateur : rien à faire ; erreur réelle : on propose les liens.
      if ((e as Error)?.name !== 'AbortError') more = true;
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(`${SHARE_TEXT} ${links.url}`);
      copied = true;
      setTimeout(() => (copied = false), 2500);
    } catch {
      window.prompt('Copiez ce lien :', links.url);
    }
  }
</script>

<section class="card share noprint">
  <h2>Partager Couyaya</h2>
  <p>Vous aimez Couyaya ? Parlez-en à d'autres parents. Pour l'instant l'application est en test privé : le message partagé indique qu'il faut un code d'invitation, à demander via <a href="/contact">Nous contacter</a>.</p>
  <div class="row">
    {#if native}<button class="primary" onclick={system}>📤 Partager…</button>{/if}
    <button onclick={copy}>{copied ? '✅ Copié' : '🔗 Copier le lien'}</button>
    {#if native && !more}<button onclick={() => (more = true)}>Autres moyens</button>{/if}
  </div>
  {#if more}
    <div class="row">
      <a class="button" href={links.whatsapp} target="_blank" rel="noopener noreferrer">WhatsApp</a>
      <a class="button" href={links.email}>E-mail</a>
      <a class="button" href={links.facebook} target="_blank" rel="noopener noreferrer">Facebook</a>
    </div>
  {/if}
</section>

<style>
  .share { text-align: center; }
  .row { display: flex; flex-wrap: wrap; gap: 0.6rem; justify-content: center; margin-top: 0.6rem; }
</style>
