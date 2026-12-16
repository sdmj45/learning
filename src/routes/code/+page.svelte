<script lang="ts">
  import LegalLinks from '$lib/components/LegalLinks.svelte';
  import Turnstile from '$lib/components/Turnstile.svelte';
  import { onMount } from 'svelte';

  const URL_ = 'https://learn.couyaya.com/code';
  const TITLE = 'Code de la route : s\'entraîner en ligne (test privé) — Couyaya';
  const DESC = "Couyaya prépare un entraînement au code de la route pour tous les candidats en France : séries thématiques, examens blancs, explications claires, interface en français, anglais ou chinois. Test privé : accès sur invitation, code à demander via la page contact.";

  let email = $state('');
  let consent = $state(false);
  let website = $state('');
  let status = $state<'idle' | 'sending' | 'sent' | 'error'>('idle');
  let error = $state('');
  let sitekey = $state('');
  let captcha = $state('');
  let captchaReset = $state(0);
  onMount(async () => {
    try {
      sitekey = ((await (await fetch('/api/status')).json()) as { captcha?: string }).captcha ?? '';
    } catch {
      /* hors connexion */
    }
  });

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    if (sitekey && !captcha) {
      error = 'Vérification anti-robot en cours : patientez un instant puis réessayez.';
      status = 'error';
      return;
    }
    status = 'sending';
    error = '';
    try {
      const response = await fetch('/api/waitlist', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email, consent, website, captcha, lang: 'fr' })
      });
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      if (response.ok) return void (status = 'sent');
      error = body.error ?? "L'inscription a échoué, réessayez plus tard.";
    } catch {
      error = "Impossible d'envoyer (hors connexion ?).";
    }
    captchaReset++;
    status = 'error';
  }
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

<p><a href="/decouvrir">← Couyaya Learn</a></p>
<article class="card">
  <h1>Code de la route : s'entraîner pas à pas</h1>
  <p><strong>Statut : test privé.</strong> L'entraînement est en cours de test et réservé aux personnes invitées. Les questions sont originales et encore en cours de relecture.</p>
  <p class="row"><a class="button primary" href="/code/app">J'ai un code d'invitation</a> <a class="button" href="/contact?sujet=invite-code">Demander un code</a></p>

  <h2>Pour qui ?</h2>
  <p>Pour toutes les personnes qui préparent l'épreuve théorique du permis de conduire en France, jeunes conducteurs comme adultes en reprise de formation. Couyaya veut offrir un entraînement clair, où l'on comprend pourquoi une réponse est bonne, à son rythme.</p>

  <h2>Ce qui est prévu</h2>
  <ul>
    <li><strong>Séries thématiques :</strong> priorités, signalisation, vitesse, croisements, conduite en sécurité, premiers secours, environnement…</li>
    <li><strong>Examens blancs :</strong> des séries chronométrées pour s'habituer au rythme de l'épreuve.</li>
    <li><strong>Explications claires :</strong> chaque règle expliquée simplement, pour comprendre plutôt que mémoriser.</li>
    <li><strong>Langue au choix :</strong> interface et explications en français, en anglais ou en chinois, pour ceux qui préfèrent réviser dans une autre langue.</li>
    <li><strong>Suivi des erreurs :</strong> les notions ratées reviennent, comme dans Couyaya Learn.</li>
  </ul>

  <h2>Un projet de l'univers Couyaya</h2>
  <p>Couyaya Learn est d'abord un jeu pour apprendre aux enfants (3-10 ans aujourd'hui, collège bientôt). Les parcours pour adultes, à commencer par le code de la route, sont prévus ensuite : découvrez <a href="/decouvrir">Couyaya Learn</a> ou le site <a href="https://couyaya.com/fr/" rel="noopener">couyaya.com</a>.</p>
  <p class="small">Couyaya n'est pas un organisme officiel et n'est pas affilié à l'administration. La qualité et la conformité du contenu seront vérifiées avant l'ouverture.</p>

  <h2>Être prévenu du lancement</h2>
  {#if status === 'sent'}
    <p class="notice" role="status">Merci ! Vous serez prévenu(e) une seule fois, au lancement.</p>
  {:else}
    <form onsubmit={submit}>
      <label>Votre e-mail<input type="email" bind:value={email} required maxlength="120" autocomplete="email" /></label>
      <input class="trap" bind:value={website} name="website" tabindex="-1" autocomplete="off" aria-hidden="true" />
      <label class="check"><input type="checkbox" bind:checked={consent} required /> <span>J'accepte que Couyaya conserve mon e-mail pour m'écrire au sujet de ce lancement. Je peux me désinscrire à tout moment en écrivant à <a href="mailto:contact@couyaya.com">contact@couyaya.com</a> (voir la <a href="/confidentialite">politique de confidentialité</a>).</span></label>
      {#if error}<p class="notice" role="alert">{error}</p>{/if}
      <div class="row">
        <Turnstile {sitekey} bind:token={captcha} reset={captchaReset} />
        <button class="primary" disabled={status === 'sending'}>{status === 'sending' ? 'Envoi…' : 'Me prévenir'}</button>
      </div>
    </form>
  {/if}
</article>
<LegalLinks />

<style>
  article ul { padding-left: 1.3rem; line-height: 1.55; }
  form { display: grid; gap: 0.8rem; max-width: 36rem; }
  label { display: grid; gap: 0.3rem; font-weight: 700; }
  .check { display: flex; gap: 0.6rem; align-items: flex-start; font-weight: 400; }
  .trap { position: absolute; left: -9999px; width: 1px; height: 1px; opacity: 0; }
  .row { display: flex; gap: 0.6rem; flex-wrap: wrap; }
</style>
