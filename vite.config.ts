import { sveltekit } from '@sveltejs/kit/vite';
import { parse } from 'yaml';
import { defineConfig, type Plugin } from 'vite';

/** Les paquets de contenu YAML sont convertis en JSON au moment du build. */
const yaml = (): Plugin => ({
  name: 'yaml',
  transform(code, id) {
    if (id.endsWith('.yaml')) return { code: `export default ${JSON.stringify(parse(code))};`, map: null };
  }
});

export default defineConfig({ plugins: [yaml(), sveltekit()] });
