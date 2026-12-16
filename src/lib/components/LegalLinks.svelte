<script lang="ts">
  /** `couyaya` : ajoute un lien discret vers le site Couyaya (pages parents et pages publiques seulement, jamais l'interface enfant). */
  let { couyaya = false }: { couyaya?: boolean } = $props();
</script>

<footer class="legal-links noprint">
  <a href="/decouvrir">Découvrir Couyaya</a> · <a href="/contact">Nous contacter</a> · <a href="/mentions-legales">Mentions légales</a> · <a href="/confidentialite">Confidentialité</a> · <a href="/conditions">Conditions d'utilisation</a>
  {#if couyaya}<br /><a href="https://couyaya.com/fr/">Couyaya — toilettes, eau, wifi près de vous</a>{/if}
</footer>

<style>
  .legal-links { margin: 2rem auto 0; max-width: 40rem; text-align: center; font-size: 1rem; line-height: 1.8; background: #fff; border-radius: 1.2rem; padding: 0.6rem 1rem; box-shadow: 0 3px 10px rgb(27 58 92 / 0.12); }
</style>
