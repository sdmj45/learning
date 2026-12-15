<script lang="ts">
  import LegalLinks from '$lib/components/LegalLinks.svelte';
  import { PUBLISHER as P } from '$lib/legal';
</script>

<svelte:head><title>Politique de confidentialité — Couyaya</title></svelte:head>
<p><a href="/">← Couyaya</a></p>
<article class="card legal">
  <h1>Politique de confidentialité</h1>
  <p><strong>En bref :</strong> Couyaya n'a pas de compte, pas de publicité, et l'éditeur ne reçoit pas les données de vos enfants. Tout reste sur votre appareil.</p>

  <h2>Qui est responsable ?</h2>
  <p>{P.name} — contact : {P.email}.</p>

  <h2>Quelles données, et où ?</h2>
  <p>Les prénoms (ou surnoms) des enfants, leur année de naissance, leur classe, leurs réponses aux exercices, leurs scores, les réglages des parents et le code parent (conservé sous forme d'empreinte, jamais en clair) sont enregistrés <strong>uniquement dans le navigateur de votre appareil</strong> (IndexedDB et stockage local). Ils ne sont pas envoyés à l'éditeur et ne peuvent pas être consultés par lui.</p>
  <p>Conséquence : si vous effacez les données du site ou changez d'appareil, elles sont perdues. L'espace parents permet d'exporter une sauvegarde et de la réimporter.</p>

  <h2>Ce qui peut quitter l'appareil</h2>
  <ul>
    <li><strong>Hébergement :</strong> en consultant le site, votre navigateur contacte Cloudflare (hébergeur), qui peut enregistrer des journaux techniques (adresse IP, date).</li>
    <li><strong>Reconnaissance vocale (facultative, pour la lecture à voix haute et les questions orales) :</strong> avec le mode « navigateur », Chrome envoie l'enregistrement à Google pour le transcrire. Avec le mode « local », un petit modèle (Whisper, téléchargé depuis Hugging Face et un CDN public) fonctionne sur l'appareil : aucun son n'est envoyé. Les parents peuvent choisir le mode dans l'espace parents. Le micro n'est activé que lorsque l'enfant touche le bouton.</li>
    <li><strong>Diagnostic par IA (facultatif, désactivé par défaut) :</strong> seulement si un parent l'active, une image de devoir <em>dont les noms sont masqués sur l'appareil</em> est envoyée au service d'IA choisi. Aucun nom, identifiant ni historique de l'enfant n'est joint. Les réponses aux exercices de mathématiques ne sont jamais notées par l'IA.</li>
  </ul>

  <h2>Cookies et traceurs</h2>
  <p>Aucun cookie publicitaire ni outil de mesure d'audience. Le stockage local sert uniquement au fonctionnement (profils, réglages, progression, préférences).</p>

  <h2>Enfants</h2>
  <p>Le site s'adresse aux parents, qui créent les profils et gèrent l'espace parents. Les enfants jouent sous la responsabilité de leurs parents. Aucune donnée n'est collectée auprès des enfants par l'éditeur.</p>

  <h2>Vos droits</h2>
  <p>Comme les données restent sur votre appareil, vous les maîtrisez directement : l'espace parents permet de les consulter, de les exporter, de supprimer l'historique d'un enfant ou de tout effacer. Pour toute question, ou pour les journaux techniques de l'hébergeur, écrivez à {P.email}. Vous pouvez aussi saisir la CNIL (cnil.fr).</p>
  <p class="small">Dernière mise à jour : {P.updated}</p>
</article>
<LegalLinks />

<style>
  .legal { line-height: 1.55; }
  .legal h1 { font-size: 1.8rem; }
</style>
