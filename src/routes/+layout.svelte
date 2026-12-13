<script lang="ts">
  import '../app.css';
  import Scenery from '$lib/components/Scenery.svelte';
  import FullscreenButton from '$lib/components/FullscreenButton.svelte';
  import MusicButton from '$lib/components/MusicButton.svelte';
  import '$lib/install.svelte';
  import UpdateBanner from '$lib/components/UpdateBanner.svelte';
  let { children } = $props();
</script>

<Scenery />
<MusicButton />
<FullscreenButton />
<img class="couyaya noprint" src="/couyaya-logo.png" alt="Couyaya" />

<main>
  <UpdateBanner />
  {@render children()}
</main>
