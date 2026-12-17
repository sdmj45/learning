<script lang="ts">
  import LegalLinks from '$lib/components/LegalLinks.svelte';
  import { PUBLISHER as P } from '$lib/legal';
</script>

<svelte:head><title>Conditions d'utilisation — Couyaya</title></svelte:head>
<p><a href="/">← Couyaya</a></p>
<article class="card legal">
  <h1>Conditions d'utilisation</h1>
  <h2>Objet</h2>
  <p>Couyaya est une application éducative gratuite permettant à des enfants de s'exercer en jouant. Elle est proposée par {P.name}.</p>
  <h2>Usage sous la responsabilité des parents</h2>
  <p>L'application est destinée à être configurée par un parent ou un tuteur, qui choisit les temps de jeu et de pause. Les enfants l'utilisent sous cette responsabilité. Les temps de jeu réglés dans l'application sont une aide : ils ne remplacent pas la surveillance d'un adulte.</p>
  <h2>Code de la route</h2>
  <p>L'entraînement au Code de la route est destiné aux adultes et jeunes conducteurs, qui l'utilisent sous leur propre responsabilité. Les questions sont originales et ne constituent ni l'examen officiel ni une garantie de réussite. Vos progrès peuvent être synchronisés entre vos appareils (désactivable à tout moment depuis la page de l'entraînement).</p>
  <h2>Contenu</h2>
  <p>Les exercices ont une visée d'entraînement et ne constituent ni un enseignement officiel, ni un diagnostic, ni une promesse de résultats scolaires. Aucun avis médical n'est donné : pour toute question sur la vue ou le sommeil de l'enfant, consultez un professionnel de santé.</p>
  <h2>Données</h2>
  <p>Les données sont conservées sur votre appareil (voir la <a href="/confidentialite">politique de confidentialité</a>). Pensez à exporter régulièrement une sauvegarde : l'éditeur ne peut pas récupérer des données effacées.</p>
  <h2>Disponibilité et évolution</h2>
  <p>Le service est fourni « en l'état », sans garantie de disponibilité continue. Des fonctions peuvent évoluer, être ajoutées (y compris, plus tard, des options payantes facultatives) ou retirées. Les fonctions gratuites actuelles n'impliquent aucun paiement.</p>
  <h2>Propriété intellectuelle</h2>
  <p>Voir les <a href="/mentions-legales">mentions légales</a>. Il est interdit de copier ou de redistribuer les contenus à des fins commerciales sans accord de l'éditeur.</p>
  <h2>Droit applicable</h2>
  <p>Droit français. Contact : {P.email}.</p>
  <p class="small">Dernière mise à jour : {P.updated}</p>
</article>
<LegalLinks />

<style>
  .legal { line-height: 1.55; }
  .legal h1 { font-size: 1.8rem; }
</style>
