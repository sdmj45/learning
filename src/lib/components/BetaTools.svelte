<script lang="ts">
  /** Espace parents, test privé : donner son avis, sauvegarde en ligne chiffrée, rapport hebdomadaire par e-mail. */
  import { account, betaApi } from '$lib/account.svelte';
  import { exportData, mergeData } from '$lib/db';
  import { decryptBackup, encryptBackup } from '$lib/cloudBackup';
  import { pushWeekly, setWeeklyFlag, weeklyEnabled } from '$lib/weeklyPush';
  import { t } from '$lib/i18n';
  import { onMount } from 'svelte';

  // — Avis
  let rating = $state(0);
  let message = $state('');
  let shot = $state('');
  let fbState = $state<'idle' | 'sending' | 'sent' | 'error'>('idle');
  let fbError = $state('');

  /** Réduit la capture sur l'appareil (1000 px, JPEG) avant l'envoi. */
  async function pick(event: Event) {
    const file = (event.target as HTMLInputElement).files?.[0];
    shot = '';
    if (!file) return;
    const bitmap = await createImageBitmap(file);
    for (const [max, q] of [[1000, 0.6], [800, 0.5], [600, 0.45]] as const) {
      const k = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(bitmap.width * k);
      canvas.height = Math.round(bitmap.height * k);
      canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const url = canvas.toDataURL('image/jpeg', q);
      if (url.length < 400_000) return void (shot = url);
    }
    fbError = t('beta.fb.big');
  }
  async function sendFeedback(event: SubmitEvent) {
    event.preventDefault();
    if (!rating) return void ((fbError = t('beta.fb.rate')), (fbState = 'error'));
    fbState = 'sending';
    const r = await betaApi.feedback(rating, message, shot || undefined).catch(() => null);
    if (r?.ok) fbState = 'sent';
    else {
      fbError = r?.body.error ?? t('beta.fb.offline');
      fbState = 'error';
    }
  }

  // — Sauvegarde en ligne
  let pass = $state('');
  let last = $state<number | null>(null);
  let bkMsg = $state('');
  let busy = $state(false);
  const when = (at: number) => new Date(at).toLocaleString();

  async function save() {
    if (pass.length < 8) return void (bkMsg = t('beta.bk.short'));
    busy = true;
    bkMsg = '';
    try {
      const blob = await encryptBackup(await exportData(), pass);
      const r = await betaApi.backupPut(blob);
      if (r.ok) {
        last = r.body.updatedAt;
        bkMsg = t('beta.bk.saved');
      } else bkMsg = r.status === 413 ? t('beta.bk.toobig') : (r.body.error ?? t('beta.fb.offline'));
    } catch {
      bkMsg = t('beta.fb.offline');
    }
    busy = false;
  }
  async function restore() {
    if (!pass) return void (bkMsg = t('beta.bk.short'));
    busy = true;
    bkMsg = '';
    try {
      const r = await betaApi.backupGet();
      if (!r.ok) bkMsg = r.status === 404 ? t('beta.bk.none') : (r.body.error ?? t('beta.fb.offline'));
      else {
        const added = await mergeData(await decryptBackup(r.body.data, pass).catch(() => Promise.reject(new Error('pass'))));
        bkMsg = t('beta.bk.restored', { a: added.attempts, c: added.children });
      }
    } catch (e) {
      bkMsg = (e as Error).message === 'pass' ? t('beta.bk.wrong') : t('beta.fb.offline');
    }
    busy = false;
  }
  async function wipe() {
    if (!confirm(t('beta.bk.confirmDelete'))) return;
    const r = await betaApi.backupDelete();
    if (r.ok) ((last = null), (bkMsg = t('beta.bk.deleted')));
  }

  // — Rapport hebdomadaire
  let weekly = $state(false);
  let wkMsg = $state('');
  async function toggle() {
    wkMsg = '';
    const r = weekly ? await betaApi.reportPut(false) : null;
    if (weekly) {
      if (r?.ok) ((weekly = false), setWeeklyFlag(false));
      return;
    }
    if (await pushWeekly().catch(() => false)) {
      weekly = true;
      setWeeklyFlag(true);
      wkMsg = account.mail ? t('beta.wk.on') : t('beta.wk.nomail');
    } else wkMsg = t('beta.fb.offline');
  }

  onMount(async () => {
    if (!account.me) return;
    const r = await betaApi.reportGet().catch(() => null);
    if (r?.ok) {
      weekly = r.body.weekly;
      setWeeklyFlag(weekly);
    } else weekly = weeklyEnabled();
    const b = await betaApi.backupGet().catch(() => null);
    if (b?.ok) last = b.body.updatedAt;
  });
</script>

<section class="card noprint">
  <details>
    <summary><h2 class="inline">💬 {t('beta.fb.title')}</h2></summary>
    {#if fbState === 'sent'}
      <p class="notice" role="status">{t('beta.fb.thanks')}</p>
    {:else}
      <form onsubmit={sendFeedback}>
        <p>{t('beta.fb.intro')}</p>
        <div class="stars" role="radiogroup" aria-label={t('beta.fb.title')}>
          {#each [1, 2, 3, 4, 5] as n (n)}
            <button type="button" role="radio" aria-checked={rating === n} class:on={rating >= n} onclick={() => (rating = n)} aria-label={`${n}/5`}>★</button>
          {/each}
        </div>
        <textarea bind:value={message} rows="4" maxlength="2000" placeholder={t('beta.fb.placeholder')}></textarea>
        <label>{t('beta.fb.shot')} <input type="file" accept="image/*" onchange={pick} /></label>
        {#if shot}<img class="shot" src={shot} alt="" />{/if}
        {#if fbState === 'error'}<p class="notice" role="alert">{fbError}</p>{/if}
        <button class="primary" disabled={fbState === 'sending'}>{t('beta.fb.send')}</button>
        <p class="small">{t('beta.fb.privacy')}</p>
      </form>
    {/if}
  </details>
</section>

{#if account.me}
  <section class="card noprint">
    <details>
      <summary><h2 class="inline">☁️ {t('beta.bk.title')}</h2></summary>
      <p>{t('beta.bk.intro')}</p>
      <p class="notice">{t('beta.bk.warn')}</p>
      <label>{t('beta.bk.pass')} <input type="password" bind:value={pass} autocomplete="off" minlength="8" /></label>
      <div class="row">
        <button class="primary" disabled={busy} onclick={save}>{t('beta.bk.save')}</button>
        <button disabled={busy} onclick={restore}>{t('beta.bk.restore')}</button>
        {#if last}<button disabled={busy} onclick={wipe}>{t('beta.bk.delete')}</button>{/if}
      </div>
      <p class="small">{last ? t('beta.bk.last', { when: when(last) }) : t('beta.bk.never')}</p>
      {#if bkMsg}<p class="notice" role="status">{bkMsg}</p>{/if}
    </details>
  </section>

  <section class="card noprint">
    <details>
      <summary><h2 class="inline">📧 {t('beta.wk.title')}</h2></summary>
      <p>{t('beta.wk.intro')}</p>
      <label class="check"><input type="checkbox" checked={weekly} onchange={toggle} /> {t('beta.wk.toggle')}</label>
      {#if wkMsg}<p class="notice" role="status">{wkMsg}</p>{/if}
    </details>
  </section>
{/if}

<style>
  .inline { display: inline; font-size: 1.2rem; }
  form, details > :global(label) { display: grid; gap: 0.7rem; margin-top: 0.6rem; }
  textarea { font: inherit; border-radius: 1.2rem; border: 3px solid var(--line); padding: 0.6rem 1rem; background: var(--card); color: var(--ink); }
  .stars { display: flex; gap: 0.3rem; }
  .stars button { min-height: 3rem; width: 3rem; padding: 0; font-size: 1.8rem; color: #b8c2d6; }
  .stars button.on { color: #f5b301; }
  .shot { max-width: 14rem; border-radius: 1rem; }
  .row { display: flex; gap: 0.6rem; flex-wrap: wrap; margin: 0.6rem 0; }
  .check { display: flex; gap: 0.6rem; align-items: center; }
  .check input { min-height: 0; width: 1.5rem; height: 1.5rem; }
</style>
