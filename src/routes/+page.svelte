<script lang="ts">
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import InstallButton from '$lib/components/InstallButton.svelte';
  import PinPad from '$lib/components/PinPad.svelte';
  import { createFamily, db, hashPin, type Child } from '$lib/db';
  import { t } from '$lib/i18n';
  import { currentChild, login, setCode } from '$lib/session';

  /** « login » : choisir son profil puis taper son code ; « create » : en choisir un ; « forgot » : un parent le retrouve. */
  let mode = $state<'login' | 'create' | 'forgot'>('login');
  let loaded = $state(false);
  let children = $state.raw<Child[]>([]);
  let code = $state('');
  let message = $state('');
  let chosen = $state.raw<Child>();
  let first = $state('');
  let parentOk = $state(false);
  let pin = $state('');
  let problem = $state(false);
  const year = new Date().getFullYear();
  const blank = (): Omit<Child, 'id'> => ({ displayName: '', birthYear: year - 7, schoolLevel: '', gender: 'boy' });
  /** Une famille commence avec un enfant et en ajoute autant qu'il faut. */
  let forms = $state([blank()]);

  onMount(async () => {
    children = await db.children.toArray();
    const id = currentChild();
    if (id && children.some((c) => c.id === id)) return goto(`/enfant/${id}`, { replaceState: true });
    loaded = true;
  });

  function go(next: typeof mode, child?: Child) {
    mode = next;
    code = first = message = '';
    chosen = child;
    parentOk = false;
  }

  /** On choisit d'abord qui se connecte ; sans code, on en crée un. */
  const pick = (child: Child) => go(child.code ? 'login' : 'create', child);

  function enter(id: string) {
    login(id);
    goto(`/enfant/${id}`);
  }

  /** Le code est vérifié dès le quatrième chiffre : aucun bouton à chercher. */
  async function typed(value: string) {
    if (value.length < 4) return;
    code = '';
    if (mode === 'login' && chosen) {
      if (chosen.code === value) return enter(chosen.id);
      message = t('login.wrong');
    } else if (mode === 'create' && chosen) {
      if (!first) return void ((first = value), (message = ''));
      if (first !== value) message = t('login.mismatch');
      else if (await setCode(chosen.id, value)) return enter(chosen.id);
      else message = t('login.taken');
      first = '';
    } else if (mode === 'forgot') {
      const family = await db.family.get('family');
      parentOk = !!family && (await hashPin(value, family.pinSalt)) === family.pinHash;
      message = parentOk ? '' : t('p.badpin');
    }
  }

  $effect(() => {
    if (code.length === 4) void typed(code);
  });

  async function setup(event: SubmitEvent) {
    event.preventDefault();
    problem = !/^\d{4}$/.test(pin) || forms.some((f) => !f.displayName.trim());
    if (problem) return;
    await createFamily(pin, forms.map((f) => ({ ...f, displayName: f.displayName.trim() })));
    navigator.storage?.persist?.();
    children = await db.children.toArray();
    go('login');
  }
</script>

<header class="brand">
  <h1>🐤 Piou-Piou</h1>
  <p class="chip">{t('app.tagline')}</p>
</header>

{#if loaded && children.length === 0}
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
        <label>{t('setup.level')} <input bind:value={form.schoolLevel} maxlength="10" size="6" /></label>
        {#if forms.length > 1}<button type="button" onclick={() => forms.splice(i, 1)}>✖ {t('setup.remove')}</button>{/if}
      </fieldset>
    {/each}
    <p><button type="button" onclick={() => forms.push(blank())}>➕ {t('setup.add')}</button></p>
    <PinPad bind:value={pin} label={t('setup.pin')} />
    {#if problem}<p class="notice">{t('setup.invalid')}</p>{/if}
    <button class="primary">{t('setup.start')}</button>
  </form>
{:else if loaded}
  <div class="login">
    {#if mode !== 'forgot' && !chosen}
      <h2>{t('login.who')}</h2>
      <div class="row who bounce">
        {#each children as child (child.id)}
          <button onclick={() => pick(child)}><span aria-hidden="true">{child.gender === 'girl' ? '👧' : '👦'}</span>{child.displayName}</button>
        {/each}
      </div>
    {:else if mode === 'login' && chosen}
      <PinPad bind:value={code} label={t('login.name', { name: chosen.displayName })} />
    {:else if mode === 'create' && chosen}
      <PinPad bind:value={code} label={t(first ? 'login.again' : 'login.choose', { name: chosen.displayName })} />
    {:else if !parentOk}
      <PinPad bind:value={code} label={t('login.parentpin')} />
    {:else}
      <div class="card">
        {#each children as child (child.id)}<p>{child.displayName} : <strong>{child.code ?? t('login.nocode')}</strong></p>{/each}
      </div>
    {/if}

    {#if message}<p class="notice" role="status">{message}</p>{/if}

    {#if mode === 'login' && !chosen}
      <button onclick={() => go('forgot')}>{t('login.forgot')}</button>
      <InstallButton />
    {:else}
      <button onclick={() => go('login')}>← {t('back')}</button>
    {/if}
  </div>
{/if}

<style>
  .login { display: flex; flex-direction: column; align-items: center; gap: 0.75rem; }
  .who { justify-content: center; }
  .who button { flex-direction: column; min-width: 10rem; padding: 0.8rem 1.6rem; border-radius: 1.6rem; font-size: 1.6rem; }
  .who span { font-size: 4.5rem; line-height: 1.2; }
</style>
