<script lang="ts">
  import { page } from '$app/state';
  let { children } = $props();
</script>

<!-- Recrée la page quand l'enfant ou l'activité change, pour ne pas garder l'état précédent. -->
{#key page.url.pathname}
  {@render children()}
{/key}
