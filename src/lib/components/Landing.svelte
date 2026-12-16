<script lang="ts">
  /** Page de présentation : ce que fait Couyaya, pour qui, et pourquoi c'est sain pour les enfants. */
  import Share from './Share.svelte';
  import LegalLinks from './LegalLinks.svelte';
  import { account } from '$lib/account.svelte';
  import { t } from '$lib/i18n';
  let { onstart, children }: { onstart?: () => void; children?: import('svelte').Snippet } = $props();
</script>

{#if account.gate}<p class="notice invite" role="status"><strong>{t('acctlogin.gate')}</strong> Vous pouvez demander un code via notre <a href="/contact">page de contact</a>. <a href="/connexion">Se connecter</a></p>{/if}
<section class="hero">
  <img class="banner" src="/clay/hero-landing.webp" alt="Couyaya, le petit canard, sur ses îles flottantes" width="1600" height="900" />
  <h1>Apprendre en jouant, sans passer sa vie devant l'écran</h1>
  <p class="lead">Couyaya est un monde d'îles à explorer où chaque exercice fait grandir son petit canard. Les enfants s'amusent, révisent le programme de l'école et progressent — avec des pauses automatiques et des questions à répondre à voix haute pour reposer les yeux.</p>
  {#if onstart}
    <button class="primary big" onclick={onstart}>Créer mon espace famille — gratuit</button>
  {:else}
    <a class="button primary big" href="/?start=1">Créer mon espace famille — gratuit</a>
  {/if}
  <p class="trust"><strong>Sans publicité. Les données de vos enfants restent sur votre appareil.</strong><br />Installable sur tablette et téléphone.</p>
</section>

<section class="grid pillars">
  <div class="card feature">
    <img class="pic" src="/world/island-math.webp" alt="" width="512" height="512" loading="lazy" />
    <h2>On joue, on apprend</h2>
    <p>Une carte du monde avec une île par matière : on touche, on s'entraîne, on gagne des étoiles. La mascotte évolue de l'œuf à la couronne à chaque niveau franchi : l'envie de continuer vient du jeu, pas de la pression.</p>
  </div>
  <div class="card feature">
    <img class="pic" src="/clay/time-limit.webp" alt="" width="512" height="512" loading="lazy" />
    <h2>Du temps, pas de la dépendance</h2>
    <p>Les parents règlent le temps de jeu et la durée de la pause. Quand le temps est écoulé, l'écran se met en pause tout seul. Un objectif quotidien doux remplace le « encore un niveau ! ».</p>
  </div>
  <div class="card feature">
    <img class="pic" src="/clay/couyaya-sleep.webp" alt="" width="512" height="512" loading="lazy" />
    <h2>Des yeux qui se reposent</h2>
    <p>Entre deux questions, des « moments voix » éteignent l'écran : l'enfant écoute, répond à voix haute, et peut toujours regarder s'il en a besoin. Les parents choisissent la part de ces moments.</p>
  </div>
  <div class="card feature">
    <img class="pic" src="/clay/parent-progress.webp" alt="" width="512" height="512" loading="lazy" />
    <h2>Des progrès visibles</h2>
    <p>Un bilan par matière montre les points forts et ce qu'il faut retravailler, avec l'évolution des erreurs d'une semaine à l'autre. Les notions souvent ratées reviennent plus souvent, les réussies s'espacent.</p>
  </div>
</section>

<section class="card">
  <h2>Un programme pensé pour l'école</h2>
  <p>Des exercices de la maternelle au CM2, inspirés des programmes de l'Éducation nationale : mathématiques, français, anglais (avec lecture à voix haute et note de prononciation), sciences, histoire, géographie et éducation civique. Plus de 1 300 questions, avec indices et explications ; chaque enfant a son propre parcours, adapté à son niveau et à ses envies.</p>
</section>

<section class="card">
  <h2>La vie privée avant tout</h2>
  <p>Les prénoms, les réponses et les scores des enfants restent <strong>sur votre appareil</strong>. Rien n'est vendu ni utilisé pour de la publicité. Les parents gardent la main : sauvegarde, effacement, réglages — tout est dans l'espace parents, protégé par un code.</p>
</section>

<section class="hero">
  {#if onstart}
    <button class="primary big" onclick={onstart}>Commencer avec mes enfants</button>
  {:else}
    <a class="button primary big" href="/?start=1">Commencer avec mes enfants</a>
  {/if}
</section>
{@render children?.()}
<Share />
<LegalLinks />

<style>
  .hero { text-align: center; display: flex; flex-direction: column; align-items: center; gap: 0.8rem; margin: 1rem 0 1.5rem; }
  .hero h1 { margin: 0; font-size: clamp(1.7rem, 5vw, 2.6rem); line-height: 1.15; }
  .banner { width: 100%; max-width: 54rem; height: auto; border-radius: 1.5rem; box-shadow: 0 10px 30px rgb(40 60 110 / 0.2); }
  .trust { margin: 0; max-width: 34rem; background: #fff; border-radius: 1.2rem; padding: 0.6rem 1.1rem; font-size: 1.05rem; line-height: 1.4; box-shadow: 0 3px 10px rgb(27 58 92 / 0.12); }
  .lead { max-width: 40rem; margin: 0; }
  .invite { text-align: center; margin-top: 0.5rem; }
  .big { font-size: 1.3rem; padding: 0.8rem 2rem; }
  .pillars { margin-bottom: 1rem; grid-template-columns: repeat(auto-fit, minmax(min(100%, 19rem), 1fr)); }
  .pillars p { text-align: left; font-size: 1rem; }
  .pillars h2 { margin: 0.2rem 0; text-align: left; }
  .feature { display: flex; flex-direction: column; align-items: center; gap: 0.4rem; }
  .feature :global(.pic) { width: min(11rem, 60%); height: auto; filter: drop-shadow(0 6px 8px rgb(27 58 92 / 0.2)); }
  .feature h2, .feature p { align-self: stretch; }
  section.card { margin-bottom: 1rem; }
</style>
