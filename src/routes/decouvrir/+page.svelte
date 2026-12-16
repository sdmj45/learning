<script lang="ts">
  import Landing from '$lib/components/Landing.svelte';
  const URL_ = 'https://learn.couyaya.com/decouvrir';
  const TITLE = 'Couyaya Learn — apprendre en jouant (3-10 ans, bientôt collège)';
  const DESC = "Couyaya Learn : un jeu pour apprendre avec le programme français, de la maternelle au CM2 (3-10 ans). Bêta privée, extension au collège bientôt, code de la route prévu pour les adultes. Sans publicité, données sur l'appareil.";
</script>

<svelte:head>
  <title>{TITLE}</title>
  <meta name="description" content={DESC} />
  <link rel="canonical" href={URL_} />
  <meta property="og:title" content={TITLE} />
  <meta property="og:description" content={DESC} />
  <meta property="og:url" content={URL_} />
  <meta property="og:locale" content="fr_FR" />
  <meta name="twitter:title" content={TITLE} />
  <meta name="twitter:description" content={DESC} />
  <meta name="twitter:image" content="https://learn.couyaya.com/og-share.jpg" />
</svelte:head>

<Landing>
  <section class="card">
    <h2>Pour qui ?</h2>
    <p><strong>Aujourd'hui :</strong> les enfants de 3 à 10 ans, de la maternelle (petite section) au CM2. Un mode « tout-petits » propose des activités très simples, et chaque enfant garde son propre profil et son propre rythme.</p>
    <p><strong>Bientôt :</strong> le collège (6<sup>e</sup> à 3<sup>e</sup>) est en préparation ; il n'est pas encore disponible.</p>
    <p><strong>Prévu :</strong> des parcours pour adultes, en commençant par le <a href="/code">code de la route</a>, puis d'autres examens nationaux et civiques. Rien de tout cela n'est encore en ligne.</p>
  </section>

  <section class="card">
    <h2>Comment ça marche</h2>
    <ul>
      <li><strong>Les îles :</strong> une carte du monde avec une île par matière (mathématiques, français, anglais, sciences, histoire-géographie…).</li>
      <li><strong>L'entraînement :</strong> de courtes séries de questions, avec indices, explications et lecture à voix haute ; les notions ratées reviennent, les réussies s'espacent.</li>
      <li><strong>L'espace parents :</strong> protégé par un code, il règle le temps de jeu, les pauses, la classe de chaque enfant et affiche les progrès par matière.</li>
      <li><strong>Sans compte pour l'enfant :</strong> les prénoms, réponses et scores restent sur l'appareil de la famille ; rien n'est revendu, aucune publicité.</li>
    </ul>
  </section>

  <section class="card">
    <h2>Feuille de route</h2>
    <ol>
      <li><strong>En cours — bêta privée :</strong> maternelle → CM2, avec le programme de l'Éducation nationale comme repère.</li>
      <li><strong>Bientôt — collège :</strong> prolongement de 6<sup>e</sup> à 3<sup>e</sup>.</li>
      <li><strong>Prévu — adultes :</strong> code de la route (<a href="/code">test privé sur invitation</a>), puis d'autres examens nationaux et civiques.</li>
    </ol>
    <p>Les dates ne sont pas fixées : nous n'annonçons une nouveauté que lorsqu'elle est réellement disponible.</p>
  </section>

  <section class="card">
    <h2>Accès à la bêta</h2>
    <p>Couyaya Learn est actuellement en bêta privée : l'accès se fait par code d'invitation, gratuitement. Pour en demander un, <a href="/contact?sujet=invite">écrivez-nous</a>. Couyaya Learn fait partie de l'univers <a href="https://couyaya.com/fr/" rel="noopener">Couyaya</a>.</p>
  </section>
</Landing>

<style>
  section ul, section ol { text-align: left; padding-left: 1.3rem; line-height: 1.55; }
</style>
