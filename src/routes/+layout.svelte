<script lang="ts">
  import '../app.css';
  import Scenery from '$lib/components/Scenery.svelte';
  import UpdateBanner from '$lib/components/UpdateBanner.svelte';
  let { children } = $props();
</script>

<Scenery />

<main>
  <UpdateBanner />
  {@render children()}
</main>
