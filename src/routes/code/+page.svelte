<script lang="ts">
  import LegalLinks from '$lib/components/LegalLinks.svelte';
  import Turnstile from '$lib/components/Turnstile.svelte';
  import { onMount } from 'svelte';

  const URL_ = 'https://learn.couyaya.com/code';
  const TITLE = 'Code de la route en français et en chinois (en préparation) — Couyaya';
  const DESC = "Couyaya prépare un entraînement au code de la route bilingue français / 中文 pour les candidats sinophones en France : séries thématiques, examens blancs, explications en chinois. En préparation — inscrivez-vous pour être prévenu.";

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
  <h1>Code de la route : français + 中文</h1>
  <p><strong>Statut : en préparation.</strong> Cette page présente le projet ; aucune question d'examen n'est encore publiée.</p>
  <p lang="zh">法国驾照理论考试（Code de la route）双语练习，面向在法国的华语考生。<strong>目前处于筹备阶段</strong>，暂未提供题目。留下邮箱，上线时我们会通知你。</p>

  <h2>Pour qui ?</h2>
  <p>Pour les candidats au permis de conduire en France qui parlent chinois (mandarin) et passent l'épreuve théorique générale : préparer l'examen dans une langue étrangère, avec un vocabulaire technique et juridique qui n'a rien d'évident, est plus difficile qu'il n'y paraît. Couyaya veut leur offrir un entraînement clair, où l'on comprend pourquoi une réponse est bonne.</p>

  <h2>Ce qui est prévu</h2>
  <ul>
    <li><strong>Séries thématiques :</strong> priorités, signalisation, vitesse, croisements, conduite en sécurité, premiers secours, environnement…</li>
    <li><strong>Examens blancs :</strong> des séries chronométrées pour s'habituer au rythme de l'épreuve.</li>
    <li><strong>Explications en chinois :</strong> chaque règle expliquée en 中文 avec les termes français à connaître.</li>
    <li><strong>Suivi des erreurs :</strong> les notions ratées reviennent, comme dans Couyaya Learn.</li>
  </ul>

  <h2>Un projet de l'univers Couyaya</h2>
  <p>Couyaya Learn est d'abord un jeu pour apprendre aux enfants (3-10 ans aujourd'hui, collège bientôt). Les parcours pour adultes, à commencer par le code de la route, sont prévus ensuite : découvrez <a href="/decouvrir">Couyaya Learn</a> ou le site <a href="https://couyaya.com/fr/" rel="noopener">couyaya.com</a>.</p>
  <p class="small">Couyaya n'est pas un organisme officiel et n'est pas affilié à l'administration. La qualité et la conformité du contenu seront vérifiées avant l'ouverture.</p>

  <h2>Être prévenu du lancement</h2>
  {#if status === 'sent'}
    <p class="notice" role="status">Merci ! Vous serez prévenu(e) une seule fois, au lancement. · 谢谢！上线时我们会通知你。</p>
  {:else}
    <form onsubmit={submit}>
      <label>Votre e-mail · 邮箱<input type="email" bind:value={email} required maxlength="120" autocomplete="email" /></label>
      <input class="trap" bind:value={website} name="website" tabindex="-1" autocomplete="off" aria-hidden="true" />
      <label class="check"><input type="checkbox" bind:checked={consent} required /> <span>J'accepte que Couyaya conserve mon e-mail pour m'écrire au sujet de ce lancement. Je peux me désinscrire à tout moment en écrivant à <a href="mailto:contact@couyaya.com">contact@couyaya.com</a> (voir la <a href="/confidentialite">politique de confidentialité</a>). · 同意仅用于上线通知。</span></label>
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
