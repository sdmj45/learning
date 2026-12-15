<script lang="ts">
  /** Clavier à chiffres dans la page : le code se saisit même si le clavier du système ne s'ouvre pas. */
  let { value = $bindable(''), label, keyboard = true }: { value?: string; label: string; keyboard?: boolean } = $props();

  const press = (digit: string) => value.length < 4 && (value += digit);
  const erase = () => (value = value.slice(0, -1));

  function key(event: KeyboardEvent) {
    if (!keyboard || event.target instanceof HTMLInputElement) return;
    if (/^\d$/.test(event.key)) press(event.key);
    else if (event.key === 'Backspace') erase();
  }
</script>

<svelte:window onkeydown={key} />

<fieldset class="pinpad">
  <legend>{label}</legend>
  <p class="dots" aria-label="{value.length} / 4">{#each { length: 4 } as _, i (i)}<span>{i < value.length ? '●' : '○'}</span>{/each}</p>
  <div class="keys">
    {#each ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as d (d)}<button type="button" onclick={() => press(d)}>{d}</button>{/each}
    <span></span>
    <button type="button" onclick={() => press('0')}>0</button>
    <button type="button" onclick={erase} aria-label="Effacer">⌫</button>
  </div>
</fieldset>

<style>
  .pinpad { border: 0; margin: 0; padding: 0; text-align: center; color: var(--ink); background: #fff; border-radius: 1.5rem; padding: 0.5rem 1rem 1rem; }
  legend { float: left; width: 100%; font-weight: bold; }
  .dots { clear: both; font-size: 1.8rem; letter-spacing: 0.5rem; margin: 0.2rem 0 0.5rem; }
  .keys { display: grid; grid-template-columns: repeat(3, 4.2rem); gap: 0.6rem; justify-content: center; }
  button { padding: 0; font-size: 1.5rem; }
</style>
