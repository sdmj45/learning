<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { account, directLogin, requestCode, verifyCode } from '$lib/account.svelte';
  import LegalLinks from '$lib/components/LegalLinks.svelte';
  import { formatInvite } from '$lib/softGate';
  import Turnstile from '$lib/components/Turnstile.svelte';
  import { t } from '$lib/i18n';

  let email = $state('');
  let invite = $state(formatInvite(page.url.searchParams.get('invite') ?? ''));
  let code = $state('');
  let secret = $state('');
  let step = $state<'email' | 'code'>('email');
  let busy = $state(false);
  let message = $state('');
  let captcha = $state('');
  let captchaReset = $state(0);

  async function send(event: SubmitEvent) {
    event.preventDefault();
    busy = true;
    message = '';
    if (account.captcha && !captcha) {
      message = 'Vérification anti-robot en cours : patientez un instant puis réessayez.';
      busy = false;
      return;
    }
    try {
      const r = await requestCode(email, invite, captcha);
      if (r.ok) step = 'code';
      else message = r.body.error ?? (r.status >= 500 ? t('acctlogin.notready') : t('acctlogin.offline'));
    } catch {
      message = t('acctlogin.offline');
    }
    captchaReset++;
    busy = false;
  }

  async function enter(event: SubmitEvent) {
    event.preventDefault();
    busy = true;
    message = '';
    try {
      const r = await directLogin(email, invite, secret);
      if (r.ok) return goto(page.url.searchParams.get('next') || '/?start=1', { replaceState: true });
      message = r.body.error ?? (r.status >= 500 ? t('acctlogin.notready') : t('acctlogin.offline'));
    } catch {
      message = t('acctlogin.offline');
    }
    busy = false;
  }

  async function verify(event: SubmitEvent) {
    event.preventDefault();
    busy = true;
    message = '';
    try {
      const r = await verifyCode(email, code, invite);
      if (r.ok) return goto(page.url.searchParams.get('next') || '/?start=1', { replaceState: true });
      message = r.body.error ?? (r.status >= 500 ? t('acctlogin.notready') : t('acctlogin.offline'));
    } catch {
      message = t('acctlogin.offline');
    }
    busy = false;
  }
</script>

<svelte:head><title>Connexion — Couyaya</title></svelte:head>
<p><a href="/decouvrir">← Couyaya</a></p>
<section class="card">
  <h1>{t('acctlogin.title')}</h1>
  {#if account.ready && account.me}
    <p>✅ {account.me.email} · <a href="/">Couyaya</a></p>
  {:else if account.ready && !account.accounts}
    <p>{t('acctlogin.nobackend')}</p>
    <p><a class="primary" href="/">{t('acctlogin.home')}</a></p>
  {:else if account.ready && !account.mail}
    <p>{t('acctlogin.private')}</p>
    <form onsubmit={enter} class="row">
      <label>{t('acctlogin.email')} <input type="email" bind:value={email} required autocomplete="email" /></label>
      <label>{t('acctlogin.invite')} <input value={invite} oninput={(e) => (invite = e.currentTarget.value = formatInvite(e.currentTarget.value))} autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="11" placeholder="XXXXX-XXXXX" /></label>
      <details><summary>{t('acctlogin.admin')}</summary><label>{t('acctlogin.secret')} <input type="password" bind:value={secret} autocomplete="current-password" /></label></details>
      <button class="primary" disabled={busy}>{t('acctlogin.enter')}</button>
    </form>
  {:else if step === 'email'}
    <p>{t('acctlogin.intro')}</p>
    <form onsubmit={send} class="row">
      <label>{t('acctlogin.email')} <input type="email" bind:value={email} required autocomplete="email" /></label>
      <label>{t('acctlogin.invite')} <input value={invite} oninput={(e) => (invite = e.currentTarget.value = formatInvite(e.currentTarget.value))} autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="11" placeholder="XXXXX-XXXXX" /></label>
      <Turnstile sitekey={account.captcha} bind:token={captcha} reset={captchaReset} />
      <button class="primary" disabled={busy}>{t('acctlogin.send')}</button>
    </form>
  {:else}
    <p>{t('acctlogin.codeSent', { email })}</p>
    <form onsubmit={verify} class="row">
      <label>{t('acctlogin.code')} <input bind:value={code} inputmode="numeric" autocomplete="one-time-code" maxlength="6" required /></label>
      <button class="primary" disabled={busy}>{t('acctlogin.verify')}</button>
      <button type="button" onclick={() => ((step = 'email'), (code = ''), (message = ''))}>{t('acctlogin.change')}</button>
    </form>
  {/if}
  {#if message}<p class="notice" role="alert">{message}</p>{/if}
  <p class="small">Pas de code d'invitation ? <a href="/contact?sujet=invite">Demandez-en un</a>.</p>
</section>
<LegalLinks />
