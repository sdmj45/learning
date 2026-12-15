<script lang="ts">
  import { diagnoseUpload, type UploadResult } from '$lib/ai/pipeline';
  import { gemini } from '$lib/ai/gemini';
  import { serverAi } from '$lib/ai/server';
  import { account, betaApi } from '$lib/account.svelte';
  import { aiSettings } from '$lib/ai/provider';
  import { concepts } from '$lib/content';
  import type { Child } from '$lib/db';
  import { t } from '$lib/i18n';
  import { recognizeLocally, sensitiveWords } from '$lib/ocr';
  import { confirm, planOf, propose } from '../../engine/plan';

  let { image, child, children, extraWords, save }: { image: Blob | undefined; child: Child; children: Child[]; extraWords: string[]; save: (values: Partial<Child>) => void } = $props();
  const settings = aiSettings();
  let on = $state(settings.enabled());
  let key = $state('');
  let consent = $state(typeof localStorage !== 'undefined' && localStorage.getItem('couyaya.ai.consent') === '1');
  function setConsent(v: boolean) {
    consent = v;
    localStorage.setItem('couyaya.ai.consent', v ? '1' : '0');
  }
  let busy = $state(false);
  let error = $state('');
  let result = $state<UploadResult>();
  let chosen = $state<string[]>([]);

  function toggle(value: boolean) {
    if (key.trim()) settings.setKey(key);
    settings.setEnabled(value);
    on = settings.enabled();
    key = '';
    error = value && !on ? t('ai.nokey') : '';
  }

  async function run() {
    if (!image) return;
    busy = true;
    error = '';
    result = undefined;
    try {
      result = await diagnoseUpload({
        image,
        concepts: concepts.concepts.map((c) => ({ id: c.id, name: t(`concept.${c.id}`) })),
        words: sensitiveWords(children.map((c) => c.displayName), extraWords),
        recognize: recognizeLocally,
        provider: account.accounts ? serverAi() : gemini(settings.key())
      });
      chosen = result.status === 'ok' ? result.items.filter((i) => i.level === 'weak').map((i) => i.conceptId) : [];
    } catch (e) {
      error = e instanceof Error ? e.message : t('ai.error');
    } finally {
      busy = false;
    }
  }

  /** Chaque notion cochée est ajoutée au plan : c'est la confirmation du parent. */
  function apply() {
    let plan = planOf(child);
    for (const id of chosen) plan = confirm(propose(plan, id, Date.now()), id);
    save({ plan });
    chosen = [];
  }
</script>

<h2>🤖 {t('ai.title')}</h2>
<div class="card">
  <p class="small">{t('ai.hint')}</p>
  {#if account.accounts}
    <p>{account.me?.ai ? t('ai.account.on') : t('ai.account.off')}</p>
    {#if account.me?.ai && account.me.quota}
      <p class="small" style:font-weight={account.me.quota.percent >= 80 ? "700" : "400"}>{t('ai.quota', { n: account.me.quota.percent })}{#if account.me.quota.percent >= 100} {t('ai.quota.full')}{:else if account.me.quota.percent >= 80} {t('ai.quota.warn')}{/if}
        {#if account.me.quota.remainingCalls !== undefined && account.me.quota.percent < 100} · {t('ai.quota.left', { n: account.me.quota.remainingCalls })}{/if}
        {#if account.me.quota.resetAt} · {t('ai.quota.reset', { d: new Date(account.me.quota.resetAt).toLocaleDateString(undefined, { timeZone: 'UTC' }) })}{/if}</p>
      <label class="small"><input type="checkbox" checked={account.me.quota.mail !== false} onchange={async (e) => { const on = e.currentTarget.checked; if ((await betaApi.quotaMail(on)).ok && account.me?.quota) account.me.quota.mail = on; }} /> {t('ai.quota.mail')}</label>
    {/if}
  {:else}
    <label><input type="checkbox" checked={on} onchange={(e) => toggle(e.currentTarget.checked)} /> {t('ai.enable')}</label>
    <label>{t('ai.key')} <input type="password" bind:value={key} autocomplete="off" placeholder={settings.key() ? '••••••••' : ''} /></label>
  {/if}
  {#if account.accounts ? account.me?.ai : on}
    <label class="small"><input type="checkbox" checked={consent} onchange={(e) => setConsent(e.currentTarget.checked)} /> {t('ai.consent')}</label>
    <button class="primary" disabled={!image || busy || !consent} onclick={run}>{busy ? t('ai.busy') : t('ai.run')}</button>
    {#if !image}<p class="small">{t('ai.needmask')}</p>{/if}
  {/if}
  {#if error}<p class="notice" role="alert">{error}</p>{/if}
  {#if result?.status === 'blocked'}
    <p class="notice" role="alert">⛔ {t('ai.blocked', { words: result.hits.join(', ') })}</p>
  {:else if result?.status === 'ok'}
    {#if result.items.length === 0}<p>{t('ai.none')}</p>{/if}
    <ul>
      {#each result.items as i (i.conceptId)}
        <li><label><input type="checkbox" checked={chosen.includes(i.conceptId)} onchange={() => (chosen = chosen.includes(i.conceptId) ? chosen.filter((c) => c !== i.conceptId) : [...chosen, i.conceptId])} /> {t(`concept.${i.conceptId}`)} — {t(`ai.level.${i.level}`)} <span class="small">{i.note}</span></label></li>
      {/each}
    </ul>
    {#if result.items.length}<button onclick={apply} disabled={!chosen.length}>{t('ai.apply')}</button>{/if}
  {/if}
</div>
