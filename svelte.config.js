import adapter from '@sveltejs/adapter-static';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

export default {
  preprocess: vitePreprocess(),
  kit: {
    adapter: adapter({ fallback: 'index.html' }),
    // La coquille mise en cache sert toutes les adresses : ses chemins doivent être absolus.
    paths: { relative: false }
  }
};
