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

export default defineConfig(({ command }) => ({
  plugins: [yaml(), sveltekit()],
  // La clé Gemini du .env ne sert qu'en développement : un build publié ne doit jamais la contenir.
  define: command === 'build' ? { 'import.meta.env.VITE_GEMINI_API_KEY': '""' } : {}
}));
