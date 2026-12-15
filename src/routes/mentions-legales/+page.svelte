<script lang="ts">
  import LegalLinks from '$lib/components/LegalLinks.svelte';
  import { PUBLISHER as P } from '$lib/legal';
</script>

<svelte:head><title>Mentions légales — Couyaya</title></svelte:head>
<p><a href="/">← Couyaya</a></p>
<article class="card legal">
  <h1>Mentions légales</h1>
  <h2>Éditeur</h2>
  <p>{P.name} — {P.status}<br />Contact : <a href="mailto:{P.email}">{P.email}</a></p>
  <p class="small">Conformément à l'article 6, III, 2 de la loi n° 2004-575 du 21 juin 2004 (LCEN), l'éditeur, personne non professionnelle, a choisi de rester anonyme et a communiqué son identité à l'hébergeur.</p>
  <h2>Hébergeur</h2>
  <p>Cloudflare, Inc., 101 Townsend St, San Francisco, CA 94107, États-Unis — téléphone : +1 (888) 993-5273 (hébergement du site, via Cloudflare Pages).</p>
  <h2>Propriété intellectuelle</h2>
  <p>Le nom, le logo et la mascotte Couyaya, ainsi que les exercices et textes du site, sont la propriété de l'éditeur. Les icônes d'illustration (Fluent Emoji, licence MIT) et les composants libres utilisés sont listés dans le dépôt du projet.</p>
  <h2>Contenu pédagogique</h2>
  <p>Les exercices sont rédigés en s'inspirant des programmes de l'Éducation nationale ; ils ne sont ni édités, ni validés, ni endossés par le ministère. Malgré le soin apporté, une erreur peut subsister : merci de la signaler à l'adresse de contact.</p>
  <p class="small">Dernière mise à jour : {P.updated}</p>
</article>
<LegalLinks />

<style>
  .legal { line-height: 1.55; }
  .legal h1 { font-size: 1.8rem; }
</style>
