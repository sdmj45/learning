import adapter from '@sveltejs/adapter-static';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

export default {
  preprocess: vitePreprocess(),
  kit: {
    adapter: adapter({ fallback: 'index.html' }),
    // La coquille mise en cache sert toutes les adresses : ses chemins doivent être absolus.
    paths: { relative: false },
    // Les fichiers cachés (.gitkeep…) ne sont pas publiés : les précacher ferait échouer l'installation du service worker.
    serviceWorker: { files: (file) => !/(^|\/)\./.test(file) }
  }
};
