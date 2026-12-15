<script lang="ts">
  /** « Partager Couyaya » : partage du système si disponible, sinon liens simples (aucun script tiers). */
  import { t } from '$lib/i18n';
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
      window.prompt(t('share.prompt'), links.url);
    }
  }
</script>

<section class="card share noprint">
  <h2>{t('share.title')}</h2>
  <p>{t('share.intro')} <a href="/contact">{t('share.contact')}</a>.</p>
  <div class="row">
    {#if native}<button class="primary" onclick={system}>{t('share.native')}</button>{/if}
    <button onclick={copy}>{copied ? t('share.copied') : t('share.copy')}</button>
    {#if native && !more}<button onclick={() => (more = true)}>{t('share.more')}</button>{/if}
  </div>
  {#if more}
    <div class="row">
      <a class="button" href={links.whatsapp} target="_blank" rel="noopener noreferrer">WhatsApp</a>
      <a class="button" href={links.email}>{t('share.email')}</a>
      <a class="button" href={links.facebook} target="_blank" rel="noopener noreferrer">Facebook</a>
    </div>
  {/if}
</section>

<style>
  .share { text-align: center; }
  .row { display: flex; flex-wrap: wrap; gap: 0.6rem; justify-content: center; margin-top: 0.6rem; }
</style>
