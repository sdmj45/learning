<script lang="ts">
  /** Liste toutes les questions à choix du contenu avec la bonne réponse (la première option du contenu). */
  import { templates } from '$lib/content';
  import { t } from '$lib/i18n';
  import { goto } from '$app/navigation';
  import { onMount } from 'svelte';
  import PackDownload from '$lib/components/PackDownload.svelte';
  import { ensureAll, packStatus } from '$lib/content/packs.svelte';

  // Les réponses sont visibles : réservé aux parents (déverrouillés dans cette session).
  let allowed = $state(false);
  onMount(() => {
    allowed = !!sessionStorage.getItem('couyaya.parent');
    if (!allowed) void goto('/parent');
    else load();
  });
  // Les questions sont dans des paquets téléchargés à la demande : on les prend tous pour cette liste.
  let loaded = $state(false);
  function load() {
    ensureAll().then(() => (loaded = true), () => {});
  }

  const text = (key: string) => t(key, undefined, 'en');
  const label = (s: string) => (s.includes('.') || s.includes('-') ? text(s) : s);
  const rows = $derived(!loaded ? [] : templates.flatMap((tpl) =>
    (tpl.items ?? []).map((it) => ({
      key: `${tpl.id}/${it.id}`,
      concept: tpl.conceptId,
      group: tpl.conceptId.split('.')[0],
      q: text(it.q ?? `q.${tpl.id}`),
      word: it.word,
      ok: label(it.options[0]),
      others: it.options.slice(1).map(label)
    }))
  ));
  const groups = $derived([...new Set(rows.map((r) => r.group))]);
  let group = $state('');
  let search = $state('');
  const shown = $derived(rows.filter((r) => (!group || r.group === group) && (!search || `${r.q} ${r.ok} ${r.concept}`.toLowerCase().includes(search.toLowerCase()))));
</script>

{#if allowed}
<p><a href="/parent">← {t('back')}</a></p>
<h1>🔎 {t('p.questions')}</h1>
<PackDownload onretry={load} />
<p class="small">{t('p.questions.help', { n: rows.length })}</p>
<p class="row">
  <select bind:value={group}>
    <option value="">{t('p.questions.all')}</option>
    {#each groups as g (g)}<option value={g}>{g}</option>{/each}
  </select>
  <input type="search" bind:value={search} placeholder={t('p.questions.search')} />
  <span>{shown.length}</span>
</p>
<ul class="qs">
  {#each shown as r (r.key)}
    <li class="card">
      <small>{r.concept} · {r.key}</small>
      <p><strong>{r.q}</strong>{#if r.word} — « {r.word} »{/if}</p>
      <p>✅ {r.ok}</p>
      <p class="small">✖ {r.others.join(' · ')}</p>
    </li>
  {/each}
</ul>
{/if}

<style>
  .qs { list-style: none; padding: 0; display: grid; gap: 0.5rem; }
  .qs p { margin: 0.2rem 0; }
</style>
