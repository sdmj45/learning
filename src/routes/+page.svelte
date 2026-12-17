<script lang="ts">
  import { PICKABLE } from '../engine/curriculum';
  import E from '$lib/components/E.svelte';
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import Duck3D from '$lib/components/Duck3D.svelte';
  import InstallButton from '$lib/components/InstallButton.svelte';
  import PinPad from '$lib/components/PinPad.svelte';
  import PicPad from '$lib/components/PicPad.svelte';
  import { checkSecret, isHashed, kindOf, needLen } from '$lib/childSecret';
  import { createFamily, createRecoveryCode, db, hashPin, type Child } from '$lib/db';
  import { t } from '$lib/i18n';
  import { AVATARS, avatarOf } from '$lib/avatar';
  import { currentChild, login } from '$lib/session';
  import { page } from '$app/state';
  import Landing from '$lib/components/Landing.svelte';
  import { account, hasProduct } from '$lib/account.svelte';
  import InviteGate from '$lib/components/InviteGate.svelte';
  import LegalLinks from '$lib/components/LegalLinks.svelte';

  /** « login » : toucher son image (puis son code, s'il en a un) ; « forgot » : un parent retrouve les codes. */
  let mode = $state<'login' | 'forgot'>('login');
  let loaded = $state(false);
  /** Un nouveau visiteur voit d'abord la présentation ; « Créer mon espace famille » ouvre le formulaire. */
  let started = $state(false);
  let children = $state.raw<Child[]>([]);
  let code = $state('');
  let message = $state('');
  let chosen = $state.raw<Child>();
  let parentOk = $state(false);
  let pin = $state('');
  let pin2 = $state('');
  let problem = $state(false);
  let mismatch = $state(false);
  /** Code de récupération montré une seule fois, juste après la création de la famille. */
  let recovery = $state('');
  const year = new Date().getFullYear();
  const blank = (): Omit<Child, 'id'> => ({ displayName: '', birthYear: year - 7, schoolLevel: '', gender: 'boy' });
  /** Une famille commence avec un enfant et en ajoute autant qu'il faut. */
  let forms = $state([blank()]);

  onMount(async () => {
    children = await db.children.toArray();
    const id = currentChild();
    if (id && children.some((c) => c.id === id)) return goto(`/enfant/${id}`, { replaceState: true });
    started = page.url.searchParams.has('start');
    loaded = true;
  });

  /** Mot de passe oublié : un parent (code parent saisi) retire le mot de passe de l'enfant, qui peut en choisir un nouveau avec lui. */
  async function resetCode(id: string) {
    await db.children.update(id, { code: undefined });
    children = await db.children.toArray();
  }

  function go(next: typeof mode, child?: Child) {
    mode = next;
    code = message = '';
    chosen = child;
    parentOk = false;
  }

  /** On touche son image : sans code on entre directement, sinon on tape son code. */
  const pick = (child: Child) => (child.code ? go('login', child) : enter(child.id));

  function enter(id: string) {
    login(id);
    goto(`/enfant/${id}`);
  }

  /** Le code est vérifié dès le quatrième chiffre : aucun bouton à chercher. */
  const need = $derived(mode === 'login' && chosen ? needLen(kindOf(chosen.code) ?? 'digits') : 4);
  async function typed(value: string) {
    if (value.length < need) return;
    code = '';
    if (mode === 'login' && chosen) {
      if (await checkSecret(chosen.code, value)) return enter(chosen.id);
      message = t('login.wrong');
    } else if (mode === 'forgot') {
      const family = await db.family.get('family');
      parentOk = !!family && (await hashPin(value, family.pinSalt)) === family.pinHash;
      message = parentOk ? '' : t('p.badpin');
    }
  }

  $effect(() => {
    if (code.length === need) void typed(code);
  });

  async function setup(event: SubmitEvent) {
    event.preventDefault();
    problem = !/^\d{4}$/.test(pin) || forms.some((f) => !f.displayName.trim());
    if (problem) return;
    if (pin !== pin2) return void ((mismatch = true), (pin2 = ''));
    mismatch = false;
    await createFamily(pin, forms.map((f) => ({ ...f, displayName: f.displayName.trim() })));
    recovery = await createRecoveryCode();
    navigator.storage?.persist?.();
    children = await db.children.toArray();
    go('login');
  }
</script>

<header class="brand">
  <h1>Couyaya</h1>
  <p class="chip">{t('app.tagline')}</p>
</header>

{#if account.ready && account.soft && !account.passed}
  <InviteGate />
{:else if loaded && account.ready && account.gate && !account.me}
  <Landing onstart={() => goto('/connexion')} />
{:else if account.ready && account.gate && account.me && !hasProduct('learn')}
  <section class="card">
    <h2>🔒 {t('gate.title')}</h2>
    <p>{t('gate.noAccess')}</p>
    <p><a href="/code/app">Code de la route</a> · <a href="/contact?sujet=invite">{t('gate.contact')}</a></p>
  </section>
{:else if recovery}
  <section class="card">
    <h2>{t('p.rec.make')}</h2>
    <p>{t('p.rec.show')}</p>
    <p><strong style="font-size:2rem;letter-spacing:0.2rem">{recovery}</strong></p>
    <button class="primary" onclick={() => (recovery = '')}>{t('setup.recDone')}</button>
  </section>
{:else if loaded && children.length === 0 && !started}
  <Landing onstart={() => (started = true)} />
{:else if loaded && children.length === 0}
  <form onsubmit={setup}>
    <h2>{t('setup.title')}</h2>
    {#each forms as form, i (i)}
      <fieldset class="card row">
        <legend>{t('setup.child', { n: i + 1 })}</legend>
        <label>{t('setup.name')} <input bind:value={form.displayName} maxlength="30" /></label>
        <label>{t('setup.year')} <input type="number" bind:value={form.birthYear} min={year - 15} max={year - 3} /></label>
        <label>{t('setup.gender')}
          <select bind:value={form.gender}>
            <option value="boy">{t('setup.boy')}</option>
            <option value="girl">{t('setup.girl')}</option>
          </select>
        </label>
        <label>{t('setup.avatar')}
          <select bind:value={form.avatar}>
            <option value={undefined}>{form.gender === 'girl' ? '👧' : '👦'}</option>
            {#each AVATARS as a (a)}<option value={a}>{a}</option>{/each}
          </select>
        </label>
        <label>{t('setup.level')} <select bind:value={form.schoolLevel}>
          <option value="">{t('setup.levelAuto')}</option>
          {#each PICKABLE as g (g)}<option value={g}>{g}</option>{/each}
        </select></label>
        {#if forms.length > 1}<button type="button" onclick={() => forms.splice(i, 1)}>✖ {t('setup.remove')}</button>{/if}
      </fieldset>
    {/each}
    <p><button type="button" onclick={() => forms.push(blank())}>➕ {t('setup.add')}</button></p>
    <div class="pins">
      <PinPad bind:value={pin} label={t('setup.pin')} keyboard={pin.length < 4} />
      <PinPad bind:value={pin2} label={t('setup.pin2')} keyboard={pin.length === 4} />
    </div>
    {#if problem}<p class="notice">{t('setup.invalid')}</p>{/if}
    {#if mismatch}<p class="notice" role="alert">{t('setup.mismatch')}</p>{/if}
    <button class="primary">{t('setup.start')}</button>
    <p class="small">En continuant, vous acceptez les <a href="/conditions">conditions d'utilisation</a> ; voir la <a href="/confidentialite">politique de confidentialité</a>.</p>
  </form>
  <LegalLinks />
{:else if loaded}
  <div class="login">
    {#if mode === 'login' && !chosen}<Duck3D />{/if}
    {#if mode !== 'forgot' && !chosen}
      <h2>{t('login.who')}</h2>
      <div class="row who bounce">
        {#each children as child (child.id)}
          <button onclick={() => pick(child)}><span aria-hidden="true"><E t={avatarOf(child)} /></span>{child.displayName}</button>
        {/each}
      </div>
    {:else if mode === 'login' && chosen}
      {#if kindOf(chosen.code) === 'pics'}
        <PicPad bind:value={code} label={t('login.pics', { name: chosen.displayName })} />
      {:else}
        <PinPad bind:value={code} label={t('login.name', { name: chosen.displayName })} />
      {/if}
    {:else if !parentOk}
      <PinPad bind:value={code} label={t('login.parentpin')} />
    {:else}
      <div class="card">
        {#each children as child (child.id)}
          <p class="row">
            {child.displayName} : <strong>{child.code ? (isHashed(child.code) ? '••••' : child.code) : t('login.nocode')}</strong>
            <button onclick={() => enter(child.id)}>{t('login.enter')}</button>
            {#if child.code}<button onclick={() => resetCode(child.id)}>{t('p.code.remove')}</button>{/if}
          </p>
        {/each}
      </div>
    {/if}

    {#if message}<p class="notice" role="status">{message}</p>{/if}

    {#if mode === 'login' && !chosen}
      <details class="adult">
        <summary>🔒 {t('login.parents')}</summary>
        <a class="button" href="/parent"><E t="🔒" /> {t('login.parents')}</a>
        <button onclick={() => go('forgot')}>{t('login.forgot')}</button>
        <InstallButton />
      </details>
    {:else}
      <button onclick={() => go('login')}>← {t('back')}</button>
    {/if}
  </div>
{/if}

<style>
  .pins { display: flex; flex-wrap: wrap; gap: 1rem; justify-content: center; }
  .adult { text-align: center; }
  .adult summary { cursor: pointer; padding: 0.5rem 1rem; }
  .adult > :global(*) { margin: 0.4rem; }
  .login { display: flex; flex-direction: column; align-items: center; gap: 0.75rem; }
  .who button { animation: hop 2.8s ease-in-out infinite; }
  .who button:nth-child(2n) { animation-delay: -1.4s; }
  @keyframes hop { 0%, 70%, 100% { translate: 0 0; rotate: 0deg; } 80% { translate: 0 -0.7rem; rotate: -2deg; } 90% { translate: 0 0; rotate: 2deg; } }
  @media (prefers-reduced-motion: reduce) { .who button { animation: none; } }
  .who { justify-content: center; }
  .who button { flex-direction: column; min-width: 10rem; padding: 0.8rem 1.6rem; border-radius: 1.6rem; font-size: 1.6rem; }
  .who span { font-size: 4.5rem; line-height: 1.2; }
</style>
