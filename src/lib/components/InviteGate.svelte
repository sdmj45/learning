<script lang="ts">
  import { useInvite } from '$lib/account.svelte';
  import Landing from './Landing.svelte';
  import Pose from './Pose.svelte';
  import { t } from '$lib/i18n';

  let code = $state('');
  let wrong = $state(false);
  let busy = $state(false);

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    busy = true;
    wrong = !(await useInvite(code));
    busy = false;
  }
</script>

<section class="card gate" role="status">
  <p style="text-align:center"><Pose pose="gate-private" size={190} /></p>
  <h2>🔒 {t('gate.title')}</h2>
  <p>{t('gate.text')}</p>
  <form onsubmit={submit} class="row">
    <label>{t('acctlogin.invite')} <input bind:value={code} autocomplete="off" autocapitalize="characters" placeholder="XXXXX-XXXXX" maxlength="12" /></label>
    <button class="primary" disabled={busy || !code.trim()}>{t('gate.go')}</button>
  </form>
  {#if wrong}<p class="notice" role="alert">{t('gate.wrong')}</p>{/if}
  <p class="small">{t('gate.contact')} <a href="/contact?sujet=invite">Demander un code</a></p>
</section>
<Landing onstart={() => document.querySelector('.gate input')?.scrollIntoView({ behavior: 'smooth', block: 'center' })} />

<style>
  .gate { text-align: center; margin: 1rem 0; }
  .gate .row { justify-content: center; }
</style>
