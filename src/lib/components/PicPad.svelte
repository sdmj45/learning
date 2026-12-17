<script lang="ts">
  /** Mot de passe en images : on touche 3 images dans l'ordre. `value` = indices (« 042 »). */
  import { SECRET_PICS } from '$lib/childSecret';
  let { value = $bindable(''), label }: { value?: string; label: string } = $props();
  const press = (i: number) => value.length < 3 && (value += String(i));
  const erase = () => (value = value.slice(0, -1));
</script>

<fieldset class="picpad">
  <legend>{label}</legend>
  <p class="slots" aria-label="{value.length} / 3">{#each { length: 3 } as _, i (i)}<span>{i < value.length ? SECRET_PICS[Number(value[i])] : '○'}</span>{/each}</p>
  <div class="grid">
    {#each SECRET_PICS as pic, i (i)}<button type="button" onclick={() => press(i)} aria-label={pic}>{pic}</button>{/each}
  </div>
  <p><button type="button" class="erase" onclick={erase} aria-label="Effacer">⌫</button></p>
</fieldset>

<style>
  .picpad { border: 0; margin: 0; text-align: center; color: var(--ink); background: #fff; border-radius: 1.5rem; padding: 0.5rem 1rem 1rem; }
  legend { float: left; width: 100%; font-weight: bold; }
  .slots { clear: both; font-size: 2rem; letter-spacing: 0.6rem; margin: 0.2rem 0 0.5rem; min-height: 2.6rem; }
  .grid { display: grid; grid-template-columns: repeat(3, 4.6rem); gap: 0.6rem; justify-content: center; }
  .grid button { padding: 0; font-size: 2.2rem; height: 4.6rem; }
  .erase { font-size: 1.4rem; }
</style>
