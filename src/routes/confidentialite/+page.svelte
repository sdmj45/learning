<script lang="ts">
  import LegalLinks from '$lib/components/LegalLinks.svelte';
  import { PUBLISHER as P } from '$lib/legal';
</script>

<svelte:head><title>Politique de confidentialité — Couyaya</title></svelte:head>
<p><a href="/">← Couyaya</a></p>
<article class="card legal">
  <h1>Politique de confidentialité</h1>
  <p><strong>En bref :</strong> pas de publicité, et l'éditeur ne reçoit pas les données de vos enfants : tout reste sur votre appareil. Pendant le test privé, un compte parent (adresse e-mail + code d'invitation) peut être demandé ; les progrès sont synchronisés entre vos appareils via votre compte (désactivable à tout moment) ; vous pouvez aussi activer une sauvegarde chiffrée et un rapport hebdomadaire.</p>

  <h2>Qui est responsable ?</h2>
  <p>{P.name} — contact : {P.email}.</p>

  <h2>Quelles données, et où ?</h2>
  <p>Les prénoms (ou surnoms) des enfants, leur année de naissance, leur classe, leurs réponses aux exercices, leurs scores, les réglages des parents et le code parent (conservé sous forme d'empreinte, jamais en clair) sont enregistrés <strong>uniquement dans le navigateur de votre appareil</strong> (IndexedDB et stockage local). Ils ne sont pas envoyés à l'éditeur et ne peuvent pas être consultés par lui, sauf pour la synchronisation entre appareils (activée par défaut avec un compte) et les options facultatives décrites ci-dessous.</p>
  <p>Conséquence : si vous effacez les données du site ou changez d'appareil, elles sont perdues. L'espace parents permet d'exporter une sauvegarde et de la réimporter.</p>

  <h2>Ce qui peut quitter l'appareil</h2>
  <ul>
    <li><strong>Hébergement :</strong> en consultant le site, votre navigateur contacte Cloudflare (hébergeur), qui peut enregistrer des journaux techniques (adresse IP, date).</li>
    <li><strong>Compte parent (test privé) :</strong> votre adresse e-mail, le code d'invitation utilisé, vos sessions de connexion et, si l'IA est activée, un compteur d'usage quotidien sont stockés sur nos serveurs (Cloudflare D1) pour vous connecter. Suppression possible à tout moment dans l'espace parents (« Supprimer mon compte »).</li>
    <li><strong>Avis et contact (facultatifs) :</strong> si vous envoyez un avis (note, message, capture d'écran réduite) ou un message via « Nous contacter », ces éléments sont reçus par l'éditeur (par e-mail ou dans l'espace d'administration) uniquement pour vous répondre et améliorer l'application. Ne joignez pas de données concernant vos enfants.</li>
    <li><strong>Synchronisation entre appareils (activée par défaut pour les comptes connectés) :</strong> pour que vous retrouviez les profils et progrès en changeant d'appareil, une copie <em>compressée</em> (prénoms ou surnoms, année de naissance, classe, réglages, réponses et séances) est stockée sur nos serveurs (Cloudflare D1), liée à votre compte. Base légale : exécution du service demandé (art. 6.1.b RGPD). Pour la partie « Code de la route » (adultes et jeunes conducteurs), la copie contient aussi vos réponses, scores d'examens blancs, carnet d'erreurs, série quotidienne et la date d'examen que vous avez saisie ; elle est liée à votre compte et vous pouvez la couper ou la supprimer vous-même depuis la page de l'entraînement, sans espace parents. Une information est affichée à la première ouverture. La copie n'est pas chiffrée par une phrase secrète ; le code parent n'est jamais envoyé ; elle n'est ni analysée ni partagée. Dans l'espace parents, vous pouvez à tout moment couper la synchronisation et supprimer la copie du serveur ; la suppression du compte l'efface aussi.</li>
    <li><strong>Sauvegarde en ligne (facultative, désactivée par défaut) :</strong> si vous la lancez, vos données sont <em>chiffrées sur votre appareil</em> avec une phrase secrète que vous choisissez, puis stockées sous forme illisible. L'éditeur ne peut ni les lire ni les récupérer si vous perdez la phrase. Vous pouvez supprimer la sauvegarde à tout moment.</li>
    <li><strong>Liste d'attente « Code de la route » (facultative) :</strong> si vous laissez votre e-mail sur la page /code, il est conservé (Cloudflare D1) avec la date d'inscription, uniquement pour vous prévenir du lancement. Désinscription ou suppression sur simple demande à {P.email}.</li>
    <li><strong>Rapport hebdomadaire par e-mail (facultatif, désactivé par défaut) :</strong> si vous l'activez, un résumé de la semaine (prénoms que vous avez saisis, nombre de questions, taux de réussite, matières fortes et à travailler) est envoyé à notre serveur puis à votre adresse e-mail par notre prestataire d'envoi (Resend). Chaque e-mail contient un lien de désabonnement ; le désactiver efface le résumé conservé.</li>
    <li><strong>Reconnaissance vocale (facultative, pour la lecture à voix haute et les questions orales) :</strong> avec le mode « navigateur », Chrome envoie l'enregistrement à Google pour le transcrire. Avec le mode « local », un petit modèle (Whisper, téléchargé depuis Hugging Face et un CDN public) fonctionne sur l'appareil : aucun son n'est envoyé. Les parents peuvent choisir le mode dans l'espace parents. Le micro n'est activé que lorsque l'enfant touche le bouton.</li>
    <li><strong>Diagnostic par IA (facultatif, désactivé par défaut) :</strong> seulement si un parent l'active, une image de devoir <em>dont les noms sont masqués sur l'appareil</em> est envoyée au service d'IA choisi. Aucun nom, identifiant ni historique de l'enfant n'est joint. Les réponses aux exercices de mathématiques ne sont jamais notées par l'IA.</li>
  </ul>

  <h2>Cookies et traceurs</h2>
  <p>Aucun cookie publicitaire. Sur les pages publiques (présentation, contact, pages légales) nous utilisons, lorsqu'elle est activée, la mesure d'audience <strong>Cloudflare Web Analytics</strong> : sans cookie, sans identifiant persistant, sans profilage ; elle compte les visites et les pages vues. Elle n'est jamais chargée dans l'espace enfant ni dans l'espace parents. Le stockage local sert uniquement au fonctionnement (profils, réglages, progression, préférences).</p>

  <h2>Enfants</h2>
  <p>Le site s'adresse aux parents, qui créent les profils et gèrent l'espace parents. L'entraînement au Code de la route s'adresse à des adultes et jeunes conducteurs, qui l'utilisent directement et décident eux-mêmes de la synchronisation de leurs progrès. Les enfants jouent sous la responsabilité de leurs parents. Aucune donnée n'est collectée auprès des enfants par l'éditeur ; les progrès des enfants ne quittent l'appareil que par la synchronisation entre appareils (coupable à tout moment) ou si un parent active la sauvegarde chiffrée ou le rapport hebdomadaire.</p>

  <h2>Vos droits</h2>
  <p>Vos données d'enfants restent sur votre appareil et vous les maîtrisez directement : l'espace parents permet de les consulter, de les exporter, de supprimer l'historique d'un enfant ou de tout effacer. Pour toute question, ou pour les journaux techniques de l'hébergeur, écrivez à {P.email}. Vous pouvez aussi saisir la CNIL (cnil.fr).</p>
  <p class="small">Dernière mise à jour : {P.updated}</p>
</article>
<LegalLinks />

<style>
  .legal { line-height: 1.55; }
  .legal h1 { font-size: 1.8rem; }
</style>
