<script lang="ts">
  import E from './E.svelte';
  import { onMount } from 'svelte';
  import { db, hashPin, type Child } from '$lib/db';
  import { holdMusic } from '$lib/music';
  import { goto } from '$app/navigation';
  import { logout } from '$lib/session';
  import PinPad from './PinPad.svelte';
  import { t } from '$lib/i18n';
  import { petName } from '$lib/pet';
  import Pose from './Pose.svelte';

  let { child, seconds, onrelease }: { child: Child; seconds: number; onrelease: () => void } = $props();
  let pin = $state('');
  let wrong = $state(false);
  const clock = $derived(`${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`);

  onMount(() => {
    holdMusic(true);
    return () => holdMusic(false);
  });

  async function unlock(event: SubmitEvent) {
    event.preventDefault();
    const family = await db.family.get('family');
    wrong = !family || (await hashPin(pin, family.pinSalt)) !== family.pinHash;
    pin = '';
    if (!wrong) onrelease();
  }
</script>

<div class="lock" role="dialog" aria-modal="true">
  <p class="moon"><E t="🌙" /> 💤</p>
  <Pose pose="time-limit" size={220} level={1} girl={child.gender === 'girl'} />
  <h1>{t('break.title', { pet: petName(child) })}</h1>
  <p>{t('break.text')}</p>
  <p class="clock"><E t="⏳" /> {clock}</p>
  <!-- Un autre enfant peut prendre la suite avec son propre code. -->
  <p><button onclick={() => (logout(), goto('/'))}><E t="🚪" /> {t('login.switch')}</button></p>
  <details>
    <summary>{t('break.parent')}</summary>
    <form onsubmit={unlock} class="row">
      <PinPad bind:value={pin} label={t('p.pin')} />
      <button>{t('break.unlock')}</button>
    </form>
    {#if wrong}<p class="notice">{t('p.badpin')}</p>{/if}
  </details>
</div>

<style>
  .lock { position: fixed; inset: 0; z-index: 30; overflow-y: auto; display: flex; flex-direction: column; align-items: center; justify-content: safe center; text-align: center; padding: 4.5rem 1rem 1rem; background: linear-gradient(180deg, #2d2b63, #6b5fb5); color: #fff; }
  .lock h1 { color: #fff; text-shadow: none; }
  .moon { font-size: 4rem; margin: 0; }
  .clock { font-size: 3.5rem; margin: 0.5rem 0; }
  form { justify-content: center; margin-top: 0.75rem; }
</style>
