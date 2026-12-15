<script lang="ts">
  /** Contrôle anti-robots Cloudflare Turnstile. Ne s'affiche que si le serveur a une clé de site (sitekey non vide). */
  import { onMount } from 'svelte';

  let { sitekey, token = $bindable(''), reset = 0 }: { sitekey: string; token?: string; reset?: number } = $props();

  type Api = { render: (el: HTMLElement, o: Record<string, unknown>) => string; reset: (id?: string) => void; remove: (id?: string) => void };
  let box = $state<HTMLDivElement>();
  let id: string | undefined;

  const load = () =>
    new Promise<Api | undefined>((resolve) => {
      const w = window as unknown as { turnstile?: Api };
      if (w.turnstile) return resolve(w.turnstile);
      const script = document.createElement('script');
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.async = true;
      script.onload = () => resolve(w.turnstile);
      script.onerror = () => resolve(undefined);
      document.head.append(script);
    });

  // Rend le widget dès que la clé de site et le conteneur sont disponibles (la clé peut arriver après le montage).
  $effect(() => {
    if (!sitekey || !box || id) return;
    const el = box;
    void load().then((api) => {
      if (!api || id) return;
      id = api.render(el, {
        sitekey,
        callback: (t: string) => (token = t),
        'expired-callback': () => (token = ''),
        'error-callback': () => (token = ''),
        language: 'fr'
      });
    });
  });
  onMount(() => () => {
    const api = (window as unknown as { turnstile?: Api }).turnstile;
    if (id && api) api.remove(id);
  });

  // Un jeton ne sert qu'une fois : le parent incrémente `reset` après chaque envoi pour en obtenir un nouveau.
  $effect(() => {
    if (reset > 0 && id) {
      token = '';
      (window as unknown as { turnstile?: Api }).turnstile?.reset(id);
    }
  });
</script>

{#if sitekey}<div bind:this={box} class="turnstile"></div>{/if}
