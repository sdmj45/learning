<script lang="ts">
  import { PICKABLE, pickable } from '../../engine/curriculum';
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { categoryCounts, errorPatterns, mistakeBook } from '../../engine/errors';
  import { computeMastery } from '../../engine/mastery';
  import { childRewards } from '$lib/stars';
  import { dayKey } from '../../engine/time';
  import type { Attempt, MasteryState } from '../../engine/types';
  import { concepts } from '$lib/content';
  import { childAttempts, db, deleteAll, deleteHistory, exportChild, exportData, hashPin, createRecoveryCode, checkRecoveryCode, setParentPin, importChild, importData, mergeData, type Snapshot, voiceShare, playRule, addChild, removeChild, todayMs, type Child, type Family, type Override, type Session } from '$lib/db';
  import { PARENT_LANGS, parentLang, setParentLang, t, type Locale } from '$lib/i18n';
  import { activeMode, asrMode, setAsrMode, checkMic, resetRecognitionFlags } from '$lib/recognition';
  import { account, logout, deleteAccount, FEATURE_FLAGS } from '$lib/account.svelte';
  let delAsk = $state(false);
  let delEmail = $state('');
  let delError = $state('');
  import BetaTools from '$lib/components/BetaTools.svelte';
  import SyncTools from '$lib/components/SyncTools.svelte';
  import Share from '$lib/components/Share.svelte';
  import LegalLinks from '$lib/components/LegalLinks.svelte';
  import PinPad from '$lib/components/PinPad.svelte';
  import Pose from '$lib/components/Pose.svelte';
  import AiDiagnose from '$lib/components/AiDiagnose.svelte';
  import ProgressPanel from '$lib/components/ProgressPanel.svelte';
  import { SUBJECT_ICON, subjectOf } from '$lib/subjectOf';
  import WeeklyReport from '$lib/components/WeeklyReport.svelte';
  import PlanPanel from '$lib/components/PlanPanel.svelte';
  import UploadMask from '$lib/components/UploadMask.svelte';
  import { AVATARS, avatarOf } from '$lib/avatar';
  import { autoSnapshot, listSnapshots, restoreSnapshot, takeSnapshot } from '$lib/snapshots';
  import { setCode } from '$lib/session';
  import PicPad from '$lib/components/PicPad.svelte';
  import { defaultKind, isHashed, kindOf, needLen, type SecretKind } from '$lib/childSecret';

  const STATES: MasteryState[] = ['none', 'discovering', 'practising', 'mastered', 'consolidated'];
  let family = $state.raw<Family>();
  const TABS = ['overview', 'progress', 'plan', 'settings', 'advanced'] as const;
  let tab = $state<(typeof TABS)[number]>('overview');
  let unlocked = $state(false);
  let pin = $state('');
  let asr = $state(asrMode());
  let guideHidden = $state(typeof localStorage !== 'undefined' && localStorage.getItem('couyaya.guide') === '1');
  let forgot = $state<'' | 'code' | 'new'>('');
  let recCode = $state('');
  let recNew = $state('');
  let shownRecovery = $state('');
  let changing = $state(false);
  let newPin = $state('');
  let asrNote = $state('');
  let message = $state('');
  let children = $state.raw<Child[]>([]);
  let selected = $state('');
  let attempts = $state.raw<Attempt[]>([]);
  let overrides = $state.raw<Override[]>([]);
  let minutes = $state(0);
  let snapshots = $state.raw<Snapshot[]>([]);
  let sessions = $state.raw<Session[]>([]);
  let persisted = $state(true);
  let masked = $state<string>();
  let maskedBlob = $state.raw<Blob>();
  const keepMasked = (blob: Blob) => {
    maskedBlob = blob;
    if (masked) URL.revokeObjectURL(masked);
    masked = URL.createObjectURL(blob);
  };

  onMount(async () => {
    family = await db.family.get('family');
    if (!family) return goto('/');
    persisted = (await navigator.storage?.persist?.()) ?? false;
  });

  async function checkRecovery(event: SubmitEvent) {
    event.preventDefault();
    if (await checkRecoveryCode(recCode)) {
      message = '';
      forgot = 'new';
    } else message = t('p.rec.bad');
  }
  $effect(() => {
    if (forgot === 'new' && recNew.length === 4) {
      const pinValue = recNew;
      recNew = '';
      void setParentPin(pinValue).then(async () => {
        family = await db.family.get('family');
        forgot = '';
        recCode = '';
        message = t('p.rec.done');
      });
    }
  });
  $effect(() => {
    if (changing && newPin.length === 4) {
      const pinValue = newPin;
      newPin = '';
      changing = false;
      void setParentPin(pinValue).then(async () => {
        family = await db.family.get('family');
        message = t('p.pin.changed');
      });
    }
  });
  async function makeRecovery() {
    shownRecovery = await createRecoveryCode();
    family = await db.family.get('family');
  }

  async function unlock(event: SubmitEvent) {
    event.preventDefault();
    if ((await hashPin(pin, family!.pinSalt)) !== family!.pinHash) return void (message = t('p.badpin'));
    pin = message = '';
    unlocked = true;
    sessionStorage.setItem('couyaya.parent', '1');
    await autoSnapshot();
    await reload();
  }

  async function reload() {
    snapshots = await listSnapshots();
    family = await db.family.get('family');
    children = await db.children.toArray();
    if (selected) await show(selected);
  }

  /** Deux niveaux : la liste des enfants, puis les réglages d'un enfant (?enfant=…). */
  const view = $derived(unlocked ? (page.url.searchParams.get('enfant') ?? '') : '');
  /** Vrai quand la fiche a été ouverte depuis la liste : « retour » remonte alors l'historique. */
  let opened = false;

  $effect(() => {
    message = editing = '';
    if (view) void show(view);
  });

  function open(id: string) {
    tab = 'overview';
    opened = true;
    void goto(`/parent?enfant=${id}`);
  }

  const back = () => (opened ? history.back() : goto('/parent', { replaceState: true }));

  async function show(id: string) {
    selected = id;
    attempts = await childAttempts(id);
    overrides = await db.overrides.where({ childId: id }).toArray();
    sessions = await db.sessions.where({ childId: id }).toArray();
    minutes = Math.round((await todayMs(id)) / 60_000);
  }

  const rows = $derived(
    concepts.concepts
      .map((c) => ({ m: computeMastery(c.id, attempts), manual: overrides.find((o) => o.conceptId === c.id) }))
      .filter((r) => r.m.evidenceCount > 0 || r.manual)
  );
  const voiceStats = (id: string) => {
    try {
      const s = JSON.parse(localStorage.getItem(`couyaya.voice.${id}`) ?? '{}');
      return { turns: s.turns ?? 0, peeks: s.peeks ?? 0 };
    } catch {
      return { turns: 0, peeks: 0 };
    }
  };
  const rowsBySubject = $derived.by(() => {
    const groups = new Map<string, typeof rows>();
    for (const r of rows) groups.set(subjectOf(r.m.conceptId) ?? '?', [...(groups.get(subjectOf(r.m.conceptId) ?? '?') ?? []), r]);
    return [...groups].sort(([a], [b]) => (a === '?' ? 1 : b === '?' ? -1 : a.localeCompare(b)));
  });
  const book = $derived(mistakeBook(attempts));
  const causes = $derived(categoryCounts(book));
  const errors = $derived(errorPatterns(attempts).filter((e) => e.count >= 2));
  /** Erreurs répétées regroupées par matière puis par notion ; le type d'erreur n'est affiché que s'il est précis (pas « Autre »). */
  const errorsBySubject = $derived.by(() => {
    const concepts = new Map<string, { conceptId: string; count: number; lastAt: number; types: string[] }>();
    for (const e of errors) {
      const c = concepts.get(e.conceptId) ?? { conceptId: e.conceptId, count: 0, lastAt: 0, types: [] };
      c.count += e.count;
      c.lastAt = Math.max(c.lastAt, e.lastAt);
      if (e.errorType !== 'other') c.types.push(e.errorType);
      concepts.set(e.conceptId, c);
    }
    const groups = new Map<string, { list: typeof concepts extends Map<string, infer V> ? V[] : never; total: number }>();
    for (const c of concepts.values()) {
      const key = subjectOf(c.conceptId) ?? '?';
      const g = groups.get(key) ?? { list: [], total: 0 };
      g.list.push(c);
      g.total += c.count;
      groups.set(key, g);
    }
    for (const g of groups.values()) g.list.sort((a, b) => b.count - a.count);
    return [...groups].sort(([, a], [, b]) => b.total - a.total);
  });
  const recent = $derived(attempts.slice(-10).reverse());
  const reward = $derived(childRewards(attempts));
  const backupDue = $derived(!!family && attempts.length > 0 && Date.now() - (family.lastBackupAt ?? 0) > 7 * 86_400_000);

  async function override(conceptId: string, state: string) {
    const id = `${selected}:${conceptId}`;
    if (!state) await db.overrides.delete(id);
    else await db.overrides.put({ id, childId: selected, conceptId, state: state as MasteryState, at: Date.now() });
    await show(selected);
  }

  const current = $derived(children.find((c) => c.id === selected));

  let newName = $state('');
  let newAge = $state(7);
  let newGender = $state<'boy' | 'girl'>('boy');

  async function createChild(event: SubmitEvent) {
    event.preventDefault();
    const displayName = newName.trim();
    if (!displayName || !(newAge >= 3 && newAge <= 15)) return void (message = t('profile.invalid'));
    const max = account.me?.features?.max_children;
    if (max && children.length >= max) return void (message = t('plan.maxChildren', { n: max }));
    await addChild({ displayName, birthYear: new Date().getFullYear() - newAge, schoolLevel: '', gender: newGender });
    newName = '';
    message = t('profile.saved');
    await reload();
  }

  async function deleteProfile() {
    if (!confirm(t('p.confirm'))) return;
    await removeChild(selected);
    selected = '';
    await back();
    await reload();
  }

  /** Nouveau code tapé au clavier de la page ; `editing` porte l'enfant concerné. */
  let editing = $state('');
  let newCode = $state('');

  let newKind = $state<SecretKind>('digits');
  function editCode(id: string) {
    editing = id;
    newCode = message = '';
    const c = children.find((x) => x.id === id);
    newKind = c ? defaultKind(c) : 'digits';
  }

  async function saveCode(id: string, value: string) {
    newCode = '';
    if (!(await setCode(id, value, newKind))) return void (message = t('login.taken'));
    children = await db.children.toArray();
    editing = '';
    message = t('p.code.saved', { name: children.find((c) => c.id === id)!.displayName });
  }

  $effect(() => {
    if (editing && newCode.length === needLen(newKind)) void saveCode(editing, newCode);
  });

  async function change(values: Partial<Child>) {
    await db.children.update(selected, values);
    children = await db.children.toArray();
  }

  function setMinutes(key: 'playMin' | 'breakMin', value: number) {
    // Un nouveau réglage repart de zéro et lève la pause en cours.
    if (value >= 1 && value <= 240) void change({ [key]: value, playMs: 0, lockedUntil: 0 });
  }

  async function download() {
    await db.family.update('family', { lastBackupAt: Date.now() });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([await exportData()], { type: 'application/json' }));
    a.download = `learnnest-${dayKey(Date.now())}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    family = await db.family.get('family');
  }

  async function snap() {
    await takeSnapshot('manual');
    message = t('p.snap.saved');
    await reload();
  }

  async function restore(id: string) {
    if (!confirm(t('p.snap.confirm'))) return;
    await restoreSnapshot(id);
    family = await db.family.get('family');
    unlocked = false;
    message = t('p.snap.restored');
  }

  async function merge(event: Event & { currentTarget: HTMLInputElement }) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (file) {
      try {
        const json = await file.text();
        await takeSnapshot('before-merge');
        const r = await mergeData(json);
        message = t('p.merged', { n: r.attempts, c: r.children });
        await reload();
      } catch {
        message = t('p.importBad');
      }
    }
    input.value = '';
  }

  const stamp = (at: number) => new Date(at).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });

  async function downloadChild() {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([await exportChild(selected)], { type: 'application/json' }));
    a.download = `learnnest-${current?.displayName ?? 'profil'}-${dayKey(Date.now())}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  async function uploadChild(event: Event & { currentTarget: HTMLInputElement }) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (file) {
      try {
        await importChild(await file.text());
        message = t('p.childImported');
        await reload();
      } catch {
        message = t('p.importBad');
      }
    }
    input.value = '';
  }

  async function upload(event: Event & { currentTarget: HTMLInputElement }) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (file && confirm(t('p.importConfirm'))) {
      try {
        const json = await file.text();
        await takeSnapshot('before-restore');
        await importData(json);
        // Le code parent importé peut différer : on le redemande.
        family = await db.family.get('family');
        unlocked = false;
        message = t('p.imported');
      } catch {
        message = t('p.importBad');
      }
    }
    input.value = '';
  }

  async function wipeChild() {
    if (!confirm(t('p.confirm'))) return;
    await deleteHistory(selected);
    await show(selected);
  }

  async function wipeAll() {
    if (!confirm(t('p.confirm'))) return;
    await deleteAll();
    goto('/');
  }

  let lang = $state<Locale>(parentLang());
  function changeLang(code: Locale) {
    setParentLang(code);
    location.reload();
  }
  /** Rappels techniques : regroupés dans un encart discret sous les cartes enfants. */
  const alerts = $derived(
    [!family?.recoveryHash && !shownRecovery ? t('p.rec.cta') : '', backupDue ? t('p.backupDue') : '', !persisted ? t('p.persistNo') : ''].filter(Boolean)
  );
  const percent = (v: number | null) => (v === null ? '–' : `${Math.round(v * 100)} %`);
  const date = (at: number | null) => (at === null ? '–' : new Date(at).toLocaleDateString('fr-FR'));
</script>

{#if view && current}
  <p><button onclick={back}>← {t('p.title')}</button></p>
  <h1>{current.displayName}</h1>
{:else}
  <p><a href="/">← {t('p.leave')}</a></p>
  <h1>{t('p.title')}</h1>
{/if}
{#snippet langPicker()}
  <label class="langbar noprint">🌐 {t('lang.label')}
    <select value={lang} onchange={(e) => changeLang(e.currentTarget.value as Locale)}>
      {#each PARENT_LANGS as l (l.code)}<option value={l.code}>{l.label}</option>{/each}
    </select>
  </label>
{/snippet}
{#if message}<p class="notice" role="status">{message}</p>{/if}

{#if !unlocked && family}
  {#if forgot === ''}
  <section class="card gate">
    <div class="gl">
      <Pose pose="parent-gate" size={120} />
      <button onclick={() => (forgot = 'code')}>{t('p.forgot')}</button>
      {@render langPicker()}
    </div>
    <form onsubmit={unlock}>
      <PinPad bind:value={pin} label={t('p.pin')} />
      <button class="primary">{t('p.enter')}</button>
    </form>
  </section>
  {:else if forgot === 'code'}
    <p><button onclick={() => { forgot = ''; message = ''; }}>← {t('back')}</button></p>
    {#if family.recoveryHash}
      <form onsubmit={checkRecovery} class="row card">
        <label>{t('p.rec.label')} <input bind:value={recCode} autocomplete="off" autocapitalize="characters" maxlength="9" /></label>
        <button class="primary">{t('p.rec.check')}</button>
      </form>
    {:else}
      <p class="notice">{t('p.rec.none')}</p>
    {/if}
  {:else}
    <PinPad bind:value={recNew} label={t('p.rec.new')} />
  {/if}
{:else if unlocked && family}
  {#if shownRecovery}
    <div class="notice"><p>{t('p.rec.show')}</p><p><strong style="font-size:1.6rem;letter-spacing:0.15rem">{shownRecovery}</strong></p><button onclick={() => (shownRecovery = '')}>OK</button></div>
  {/if}
  {#if !view}
    <p style="text-align:right">{@render langPicker()}</p>
    <div class="grid">
      {#each children as c (c.id)}
        <button onclick={() => open(c.id)}><span aria-hidden="true">{avatarOf(c)}</span>{c.displayName} ›</button>
      {/each}
    </div>
    {#if alerts.length}
      <details class="alerts">
        <summary>⚠️ {t('p.alerts', { n: alerts.length })}</summary>
        {#each alerts as a (a)}<p>{a}</p>{/each}
        {#if !family.recoveryHash && !shownRecovery}<button onclick={makeRecovery}>{t('p.rec.make')}</button>{/if}
      </details>
    {/if}
  {/if}
  {#if !view && account.accounts && account.me}
    <p class="small">👤 {account.me.email} · <button onclick={logout}>{t('acct.logout')}</button>{#if account.me.admin} · <a href="/admin">🛠️ {t('acct.admin')}</a>{:else} · <button onclick={() => (delAsk = !delAsk)}>{t('acct.delete')}</button>{/if}</p>
    {#if account.me.planName}
      <p class="small">🎟️ {t('plan.current', { name: account.me.planName })}{account.me.priceNote ? ` (${account.me.priceNote})` : ''} · {t('plan.children', { n: account.me.features?.max_children ?? 1 })}{#each FEATURE_FLAGS.filter((k) => account.me?.features?.[k]) as k (k)} · {t(`plan.f.${k}`)}{/each}</p>
    {/if}
    {#if delAsk}
      <p class="small">{t('acct.delete.ask')}</p>
      <input type="email" bind:value={delEmail} autocomplete="off" />
      <button disabled={!delEmail.trim()} onclick={async () => { delError = (await deleteAccount(delEmail)) ?? ''; }}>{t('acct.delete.confirm')}</button>
      {#if delError}<p class="small">{delError}</p>{/if}
    {/if}
  {/if}
  {#if !view && !guideHidden}
    <section class="card guide">
      <h2>🚀 {t('guide.title')}</h2>
      <ol>
        <li>{t('guide.1')}</li>
        <li>{t('guide.2')}</li>
        <li>{t('guide.3')}</li>
        <li>{t('guide.4')}</li>
        <li>{t('guide.5')}</li>
      </ol>
      <button onclick={() => { guideHidden = true; localStorage.setItem('couyaya.guide', '1'); }}>{t('guide.ok')}</button>
    </section>
  {/if}
  {#if view && current}
  <div class="tabs" role="tablist">
    {#each TABS as id (id)}
      <button role="tab" aria-selected={tab === id} class:selected={tab === id} onclick={() => (tab = id)}>{t(`p.tab.${id}`)}</button>
    {/each}
  </div>

  {#if tab === 'overview'}
  <p>{t('p.today', { n: minutes })} · ⭐ {reward.stars} · 🏆 {reward.points}
    {#each reward.badges as b (b.id)} · 🏅 {t(`reward.${b.recognizes}`)}{/each}</p>

  <div class="twocol">
  <WeeklyReport {attempts} {sessions} />

  <div class="side">
  <h2>{t('p.watch')}</h2>
  <h3>{t('p.errors')}</h3>
  {#if errors.length === 0}<p>{t('p.none')}</p>{/if}
  {#each errorsBySubject as [subject, g], i (subject)}
    <details class="card" open={i === 0}>
      <summary><strong>{SUBJECT_ICON[subject] ?? '📚'} {subject === '?' ? t('p.other') : t(`subject.${subject}`)}</strong> <span class="small">· × {g.total}</span></summary>
      <ul>
        {#each g.list as c (c.conceptId)}
          <li>{t(`concept.${c.conceptId}`)} — × {c.count} <span class="small">({date(c.lastAt)}){#each c.types as ty (ty)}{" · "}{t(`errname.${ty}`)}{/each}</span></li>
        {/each}
      </ul>
    </details>
  {/each}

  <h3>{t('mistakes.title')}</h3>
  <p class="row">
    {#each ['concept', 'careless', 'reading'] as const as cat (cat)}<span class="chip">{t(`cause.${cat}`)} : {causes[cat]}</span>{/each}
  </p>
  <ul>
    {#each book.filter((m) => !m.resolved).slice(0, 10) as m (m.instanceId)}
      <li>{date(m.at)} · {t(`concept.${m.conceptId}`)} — {t(`cause.${m.category}`)}</li>
    {/each}
  </ul>


  <details class="card">
  <summary><strong>{t('p.recent')}</strong></summary>
  {#if recent.length === 0}<p>{t('p.none')}</p>{/if}
  <ul>
    {#each recent as a (a.id)}
      <li>{date(a.at)} · {t(`act.${a.activityId}`)} · {a.correct ? '✅' : '↻'} {a.inputMethod === 'parent' ? '(parent)' : ''}</li>
    {/each}
  </ul>
  </details>
  </div>
  </div>

  {:else if tab === 'progress'}
  <ProgressPanel {attempts} />
  <h2>{t('p.concepts.bySubject')}</h2>
  {#if rows.length === 0}<p>{t('p.none')}</p>{/if}
  {#each rowsBySubject as [subject, list] (subject)}
  {@const done = list.filter(({ m, manual }) => ['mastered', 'consolidated'].includes(manual?.state ?? m.state)).length}
  <details class="card">
    <summary><strong>{SUBJECT_ICON[subject] ?? '📚'} {subject === '?' ? t('p.other') : t(`subject.${subject}`)}</strong>
      <span class="small">· {t('p.sum', { n: list.length, done })}</span></summary>
    <ul class="concepts">
      {#each list as { m, manual } (m.conceptId)}
        <li>
          <span class="cname">{t(`concept.${m.conceptId}`)}</span>
          <span class="state {manual?.state ?? m.state}">{t(`state.${manual?.state ?? m.state}`)}</span>{manual ? ' ✎' : ''}
          <small>{t('p.sum.row', { n: m.evidenceCount, date: date(m.nextReviewAt) })}</small>
          <select value={manual?.state ?? ''} onchange={(e) => override(m.conceptId, e.currentTarget.value)} aria-label={t('p.override')}>
            <option value="">{t('p.auto')}</option>
            {#each STATES as st (st)}<option value={st}>{t(`state.${st}`)}</option>{/each}
          </select>
        </li>
      {/each}
    </ul>
  </details>
  {/each}

  {:else if tab === 'plan'}
  <PlanPanel child={current} save={change} {attempts} />

  {:else if tab === 'settings'}
    <p style="text-align:center"><Pose pose="parent-settings" size={110} /></p>
    <p class="row card" role="group" aria-label={t('setup.avatar')}>
      {#each AVATARS as a (a)}
        <button class:selected={avatarOf(current) === a} style="font-size:1.6rem" onclick={() => change({ avatar: a })} aria-label={a}>{a}</button>
      {/each}
    </p>
    <p class="row card">
      <label>{t('setup.name')} <input value={current.displayName} maxlength="30" onchange={(e) => e.currentTarget.value.trim() && change({ displayName: e.currentTarget.value.trim() })} /></label>
      <label>{t('profile.age')} <input type="number" min="3" max="15" value={new Date().getFullYear() - current.birthYear} onchange={(e) => e.currentTarget.valueAsNumber >= 3 && e.currentTarget.valueAsNumber <= 15 && change({ birthYear: new Date().getFullYear() - e.currentTarget.valueAsNumber })} /></label>
      <label>{t('setup.level')} <select value={pickable(current.schoolLevel)} onchange={(e) => change({ schoolLevel: e.currentTarget.value })}>
          <option value="">{t('setup.levelAuto')}</option>
          {#each PICKABLE as g (g)}<option value={g}>{g}</option>{/each}
        </select></label>
      <label>{t('setup.gender')}
        <select value={current.gender ?? 'boy'} onchange={(e) => change({ gender: e.currentTarget.value === 'girl' ? 'girl' : 'boy' })}>
          <option value="boy">{t('setup.boy')}</option>
          <option value="girl">{t('setup.girl')}</option>
        </select>
      </label>
      <label>{t('p.play')} <input type="number" min="1" max="240" value={playRule(current).playMin} onchange={(e) => setMinutes('playMin', e.currentTarget.valueAsNumber)} /></label>
      <label>{t('p.voice', { n: voiceShare(current) })} <input type="range" min="0" max="60" step="5" value={voiceShare(current)} onchange={(e) => change({ voiceShare: e.currentTarget.valueAsNumber })} /></label>
      <small>{t('p.voice.stats', voiceStats(current.id))}</small>
      <label><input type="checkbox" checked={!!current.reduceMotion} onchange={(e) => change({ reduceMotion: e.currentTarget.checked })} /> {t('p.motion')}</label>
      <label>{t('p.break')} <input type="number" min="1" max="240" value={playRule(current).breakMin} onchange={(e) => setMinutes('breakMin', e.currentTarget.valueAsNumber)} /></label>
    </p>
    <div class="card">
        <p class="row"><button onclick={() => (changing = !changing)}>{t('p.pin.change')}</button><button onclick={makeRecovery}>{t('p.rec.remake')}</button></p>
        {#if changing}<PinPad bind:value={newPin} label={t('p.rec.new')} />{/if}
        <p><a href="/parent/questions">🔎 {t('p.questions.link')}</a></p>
        <h3>🎙️ {t('p.asr')}</h3>
        <p>{asr === 'local' || activeMode() === 'local' ? t('p.asr.local') : t('p.asr.web')}</p>
        <p class="row">
          <button onclick={() => { asr = asr === 'local' ? 'auto' : 'local'; setAsrMode(asr); }}>{asr === 'local' ? t('p.asr.useAuto') : t('p.asr.useLocal')}</button>
          <button onclick={async () => (asrNote = t(`p.asr.${await checkMic()}`))}>{t('p.asr.test')}</button>
          <button onclick={() => { resetRecognitionFlags(); asrNote = t('p.asr.reset.done'); }}>{t('p.asr.reset')}</button>
        </p>
        {#if asrNote}<p class="notice">{asrNote}</p>{/if}
      </div>
    <p class="card">
      <label>
        {t('p.english')} ({current.displayName})
        <select value={current.englishImmersion === false ? 'fr' : 'en'} onchange={(e) => change({ englishImmersion: e.currentTarget.value === 'en' })}>
          <option value="en">{t('p.english.en')}</option>
          <option value="fr">{t('p.english.fr')}</option>
        </select>
      </label>
    </p>
    <div class="card">
      <p class="row">
        🔑 {t('p.code')} : <strong>{current.code ? (isHashed(current.code) ? t(kindOf(current.code) === 'pics' ? 'p.code.setpics' : 'p.code.setdigits') : current.code) : t('login.nocode')}</strong>
        {#if editing === current.id}
          <button onclick={() => (editing = '')}>{t('p.code.cancel')}</button>
        {:else}
          <button class="primary" onclick={() => editCode(current.id)}>{t('p.code.change')}</button>
          {#if current.code}<button onclick={() => change({ code: undefined })}>{t('p.code.remove')}</button>{/if}
        {/if}
      </p>
      {#if editing === current.id}
        <p class="row">
          <label><input type="radio" name="kind" checked={newKind === 'pics'} onchange={() => ((newKind = 'pics'), (newCode = ''))} /> {t('p.code.kind.pics')}</label>
          <label><input type="radio" name="kind" checked={newKind === 'digits'} onchange={() => ((newKind = 'digits'), (newCode = ''))} /> {t('p.code.kind.digits')}</label>
        </p>
        {#if newKind === 'pics'}
          <PicPad bind:value={newCode} label={t('p.code.newpics', { name: current.displayName })} />
        {:else}
          <PinPad bind:value={newCode} label={t('p.code.new', { name: current.displayName })} />
        {/if}
      {/if}
      <p class="small">{t('p.code.help')}</p>
    </div>
  {:else}
  <details class="card">
  <summary><strong>{t('mask.title')}</strong> · IA</summary>
  <UploadMask onexport={keepMasked} />
  {#if masked}
    <p class="card">✅ {t('mask.done')}<br /><img src={masked} alt="" style="max-width:20rem" /><br /><a class="button" href={masked} download="document-masque.png">{t('mask.download')}</a></p>
  {/if}

  <AiDiagnose image={maskedBlob} child={current} {children} extraWords={family?.sensitiveWords ?? []} save={change} />
  <p class="card">
    <label>{t('ai.words')} <input value={(family?.sensitiveWords ?? []).join(', ')} onchange={async (e) => { await db.family.update('family', { sensitiveWords: e.currentTarget.value.split(',').map((w) => w.trim()).filter(Boolean) }); family = await db.family.get('family'); }} /></label>
  </p>
  </details>

  <h2>{t('p.tab.data')}</h2>
  <p class="row">
    <button onclick={downloadChild}>{t('p.childExport')}</button>
    <button class="danger" onclick={wipeChild}>{t('p.deleteChild')}</button>
    {#if children.length > 1}<button class="danger" onclick={deleteProfile}>{t('p.removeChild')}</button>{/if}
  </p>
  {/if}
  {/if}

  {#if !view}
  <details class="card">
    <summary>➕ {t('setup.add')}</summary>
    <form class="row" onsubmit={createChild}>
      <label>{t('setup.name')} <input bind:value={newName} maxlength="30" /></label>
      <label>{t('profile.age')} <input type="number" min="3" max="15" bind:value={newAge} /></label>
      <label>{t('setup.gender')}
        <select bind:value={newGender}>
          <option value="boy">{t('setup.boy')}</option>
          <option value="girl">{t('setup.girl')}</option>
        </select>
      </label>
      <button class="primary">{t('profile.save')}</button>
    </form>
  </details>

  <details class="card">
  <summary><strong>{t('p.tab.data')}</strong></summary>
  <p class="row">
    <button onclick={download}>{t('p.export')}</button>
    <label class="button">{t('p.merge')} <input type="file" accept="application/json,.json" onchange={merge} hidden /></label>
    <label class="button">{t('p.childImport')} <input type="file" accept="application/json,.json" onchange={uploadChild} hidden /></label>
    <label class="button">{t('p.import')} <input type="file" accept="application/json,.json" onchange={upload} hidden /></label>
    <button class="danger" onclick={wipeAll}>{t('p.deleteAll')}</button>
  </p>

  <h2>{t('p.snap.title')}</h2>
  <div class="card">
    <p class="small">{t('p.snap.hint')}</p>
    <button onclick={snap}>{t('p.snap.make')}</button>
    <ul>
      {#each snapshots as s (s.id)}
        <li class="row">{stamp(s.at)} · {t(`p.snap.${s.label}`)} <button onclick={() => restore(s.id)}>{t('p.snap.restore')}</button></li>
      {/each}
    </ul>
  </div>
  </details>
  {/if}
{/if}

{#if unlocked && family && !view}
  <SyncTools />
  <BetaTools />
  <Share />
{/if}
<LegalLinks />

<style>
  .alerts { margin: 0.8rem 0; padding: 0.4rem 1rem; border-radius: 1.2rem; background: #fff3d6; font-size: 1rem; }
  .alerts summary { cursor: pointer; font-weight: 800; padding: 0.4rem 0; }
  .concepts { list-style: none; margin: 0.5rem 0 0; padding: 0; display: grid; gap: 0.5rem; }
  .concepts li { display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem 0.8rem; padding: 0.5rem 0; border-top: 2px solid var(--line); }
  .cname { font-weight: 800; flex: 1 1 14rem; }
  .gate { max-width: 24rem; margin: 0.5rem auto; display: grid; justify-items: center; gap: 0.6rem; text-align: center; }
  .gate .gl { display: grid; justify-items: center; gap: 0.5rem; }
  .gate form { display: grid; justify-items: center; gap: 0.6rem; width: 100%; }
  @media (min-width: 800px) and (orientation: landscape) {
    .gate { max-width: 44rem; grid-template-columns: 1fr 1fr; align-items: center; }
  }
  .langbar { display: inline-flex; gap: 0.4rem; align-items: center; font-size: 1rem; }
  .langbar select { min-height: 2.4rem; }
  .grid button { flex-direction: column; font-size: 1.4rem; border-radius: 1.6rem; padding: 0.8rem; }
  .grid span { font-size: 3.5rem; line-height: 1.2; }
  .tabs { display: flex; gap: 0.4rem; flex-wrap: wrap; margin-block: 0.6rem; position: sticky; top: 0; background: var(--bg, #fff); z-index: 5; padding-block: 0.3rem; }
  .tabs button { flex: 1; min-width: 7rem; background: var(--couyaya-sky); border-radius: 1rem; min-height: 3.4rem; }
  .tabs button.selected { background: var(--couyaya-turquoise); border-color: var(--couyaya-turquoise); color: #fff; box-shadow: 0 5px 0 #168a7c; }
  .state { padding: 0.1rem 0.5rem; border-radius: 1rem; background: #e8edf5; white-space: nowrap; }
  .state.discovering { background: #fde3e1; }
  .state.practising { background: #fff1c9; }
  .state.mastered, .state.consolidated { background: #def5e6; }
</style>
