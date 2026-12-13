<script lang="ts">
  import '../app.css';
  import UpdateBanner from '$lib/components/UpdateBanner.svelte';
  let { children } = $props();
</script>

<div class="sky" aria-hidden="true">
  <span style="top:6%">☁️</span>
  <span style="top:30%; animation-delay:-22s; font-size:3rem">☁️</span>
  <span style="top:72%; animation-delay:-41s">☁️</span>
  <span style="top:55%; animation-delay:-9s; font-size:2.2rem; animation-duration:38s">🦋</span>
</div>

<main>
  <UpdateBanner />
  {@render children()}
</main>
