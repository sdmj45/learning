import { sveltekit } from '@sveltejs/kit/vite';
import { parse } from 'yaml';
import { defineConfig, type Plugin } from 'vitest/config';
// @ts-expect-error module JS sans types (partagé avec les tests)
import { analyze, strip } from './scripts/packs.mjs';

/** Les paquets de contenu YAML sont convertis en JSON au moment du build ; les questions des modèles déclaratifs en sont retirées (voir packs). */
const yaml = (): Plugin => ({
  name: 'yaml',
  transform(code, id) {
    if (id.endsWith('.yaml')) return { code: `export default ${JSON.stringify(strip(id, parse(code)))};`, map: null };
  }
});

/**
 * Paquets de questions par matière et par classe, chargés à la demande (`virtual:packs` donne l'index, `virtual:pack/<matière>.<classe>` un paquet).
 * Chaque paquet devient un fichier à part que l'application télécharge quand l'enfant en a besoin.
 */
const packs = (): Plugin => {
  const INDEX = '\0virtual:packs';
  return {
    name: 'packs',
    resolveId(id) {
      if (id === 'virtual:packs') return INDEX;
      if (id.startsWith('virtual:pack/')) return `\0${id}`;
    },
    load(id) {
      const a = analyze();
      if (id === INDEX) {
        const buckets = Object.fromEntries(Object.entries(a.buckets as Record<string, { subject: string; grade: string }>).map(([k, b]) => [k, { subject: b.subject, grade: b.grade }]));
        const loaders = Object.keys(a.buckets).map((k) => `${JSON.stringify(k)}: () => import('virtual:pack/${k}')`);
        return `export const bucketOf = ${JSON.stringify(a.bucketOf)};\nexport const kinds = ${JSON.stringify(a.kinds)};\nexport const buckets = ${JSON.stringify(buckets)};\nexport const loaders = {\n${loaders.join(',\n')}\n};`;
      }
      if (id.startsWith('\0virtual:pack/')) {
        const b = a.buckets[id.slice('\0virtual:pack/'.length)];
        if (b) return `export default ${JSON.stringify({ templates: b.templates, fr: b.fr, en: b.en })};`;
      }
    },
    // Liste des fichiers de paquets : le service worker ne les précharge pas (ils se téléchargent à la demande, puis restent en cache).
    generateBundle(_options, bundle) {
      const files = Object.values(bundle).flatMap((c) => (c.type === 'chunk' && c.facadeModuleId?.startsWith('\0virtual:pack/') ? [`/${c.fileName}`] : []));
      if (files.length) this.emitFile({ type: 'asset', fileName: 'content-packs.json', source: JSON.stringify({ files }) });
    },
    handleHotUpdate({ file, server }) {
      if (file.includes('/content/')) server.restart();
    }
  };
};

export default defineConfig(({ command }) => ({
  plugins: [yaml(), packs(), sveltekit()],
  test: { setupFiles: ['tests/setup.ts'] },
  // La clé Gemini du .env ne sert qu'en développement : un build publié ne doit jamais la contenir.
  define: command === 'build' ? { 'import.meta.env.VITE_GEMINI_API_KEY': '""' } : {}
}));
