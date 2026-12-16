<script lang="ts">
  import LegalLinks from '$lib/components/LegalLinks.svelte';
  import { onMount } from 'svelte';
  import Turnstile from '$lib/components/Turnstile.svelte';

  const EMAIL = 'contact@couyaya.com';
  const TOPICS: [string, string][] = [
    ['question', 'Une question'],
    ['invite', "Demander un code d'invitation (Couyaya Learn, enfants)"],
    ['invite-code', "Demander un code d'invitation (Code de la route)"],
    ['bug', 'Signaler un problème'],
    ['autre', 'Autre']
  ];
  let topic = $state('question');
  let name = $state('');
  let email = $state('');
  let message = $state('');
  let website = $state('');
  let state_ = $state<'idle' | 'sending' | 'sent' | 'error'>('idle');
  let error = $state('');
  let fallback = $state(false);
  let sitekey = $state('');
  let captcha = $state('');
  let captchaReset = $state(0);
  onMount(async () => {
    const first = new URLSearchParams(location.search).get('sujet');
    if (TOPICS.some(([k]) => k === first)) topic = first!;
    try {
      sitekey = ((await (await fetch('/api/status')).json()) as { captcha?: string }).captcha ?? '';
    } catch {
      /* hors connexion : pas de contrôle */
    }
  });

  const mailto = $derived(
    `mailto:${EMAIL}?subject=${encodeURIComponent('[Couyaya] ' + (TOPICS.find(([k]) => k === topic)?.[1] ?? ''))}&body=${encodeURIComponent(message)}`
  );

  async function send(event: SubmitEvent) {
    event.preventDefault();
    if (sitekey && !captcha) {
      error = 'Vérification anti-robot en cours : patientez un instant puis réessayez.';
      state_ = 'error';
      return;
    }
    state_ = 'sending';
    error = '';
    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ topic, name, email, message, website, captcha })
      });
      const body = (await response.json().catch(() => ({}))) as { error?: string; mailto?: boolean };
      if (response.ok) return void (state_ = 'sent');
      fallback = !!body.mailto || response.status >= 500 || response.status === 404;
      error = fallback ? "L'envoi direct n'est pas disponible pour le moment : utilisez le lien e-mail ci-dessous." : (body.error ?? 'Erreur');
    } catch {
      fallback = true;
      error = "Impossible d'envoyer (hors connexion ?). Vous pouvez écrire directement par e-mail.";
    }
    captchaReset++;
    state_ = 'error';
  }
</script>

<svelte:head>
  <title>Nous contacter — Couyaya Learn</title>
  <meta name="description" content="Une question, un code d'invitation pour la bêta de Couyaya Learn, un problème à signaler ? Écrivez-nous par e-mail ou avec le formulaire." />
  <link rel="canonical" href="https://learn.couyaya.com/contact" />
  <meta property="og:title" content="Nous contacter — Couyaya Learn" />
  <meta property="og:description" content="Une question ou une demande de code d'invitation pour la bêta de Couyaya Learn : écrivez-nous." />
  <meta property="og:url" content="https://learn.couyaya.com/contact" />
</svelte:head>
<p><a href="/">← Couyaya</a></p>
<article class="card">
  <h1>Nous contacter</h1>
  <p>Une question, une idée, un problème, ou l'envie d'essayer Couyaya ? Écrivez-nous : <a href={`mailto:${EMAIL}`}>{EMAIL}</a>, ou utilisez le formulaire.</p>
  {#if state_ === 'sent'}
    <p class="notice" role="status">Merci ! Votre message est parti, nous vous répondons par e-mail.</p>
  {:else}
    <form onsubmit={send}>
      <label>Sujet
        <select bind:value={topic}>{#each TOPICS as [k, label] (k)}<option value={k}>{label}</option>{/each}</select>
      </label>
      <label>Votre prénom (facultatif)<input bind:value={name} maxlength="80" autocomplete="given-name" /></label>
      <label>Votre e-mail<input type="email" bind:value={email} required maxlength="120" autocomplete="email" /></label>
      <label>Message<textarea bind:value={message} required minlength="10" maxlength="2000" rows="6"></textarea></label>
      <input class="trap" bind:value={website} name="website" tabindex="-1" autocomplete="off" aria-hidden="true" />
      <p class="small">Votre e-mail ne sert qu'à vous répondre (voir la <a href="/confidentialite">confidentialité</a>). Ne nous écrivez pas les prénoms ou données de vos enfants.</p>
      {#if error}<p class="notice" role="alert">{error}</p>{/if}
      <div class="row">
        <Turnstile {sitekey} bind:token={captcha} reset={captchaReset} />
        <button class="primary" disabled={state_ === 'sending'}>{state_ === 'sending' ? 'Envoi…' : 'Envoyer'}</button>
        {#if fallback}<a class="button" href={mailto}>Écrire par e-mail</a>{/if}
      </div>
    </form>
  {/if}
</article>
<LegalLinks />

<style>
  form { display: grid; gap: 0.8rem; max-width: 36rem; }
  label { display: grid; gap: 0.3rem; font-weight: 700; }
  textarea { font: inherit; border-radius: 1.2rem; border: 3px solid var(--line); padding: 0.6rem 1rem; background: var(--card); color: var(--ink); }
  .trap { position: absolute; left: -9999px; width: 1px; height: 1px; opacity: 0; }
  .row { display: flex; gap: 0.6rem; flex-wrap: wrap; }
</style>
