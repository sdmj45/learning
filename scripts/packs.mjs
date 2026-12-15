// Découpe du contenu par matière et par classe : seuls les gros morceaux (questions des modèles déclaratifs et leurs textes) sont
// téléchargés à la demande ; concepts, activités et chaînes d'interface restent dans l'application.
// Ajouter du contenu : déclarer le modèle dans content/<matière>/templates.yaml avec un concept qui a une classe, rien d'autre.
import { existsSync, readFileSync } from 'node:fs';
import { parse } from 'yaml';

export const SUBJECTS = ['math', 'french', 'geography', 'emc', 'english', 'science', 'history', 'chinese'];
/** Un modèle est « à la demande » s'il porte ses questions dans le YAML. */
export const PAYLOAD = ['items', 'sort', 'classify', 'match'];
const read = (file) => (existsSync(file) ? parse(readFileSync(file, 'utf8')) : undefined);
const STRING_FILES = ['content/i18n/fr.yaml', ...SUBJECTS.map((s) => `content/${s}/fr.yaml`)];
const EN_FILES = ['content/i18n/en.yaml', 'content/english/en.yaml'];

/** Famille de réponse d'un modèle à la demande (sert à varier les séries avant même son téléchargement). */
const kindOf = (t) => (t.sort ? 'sort' : t.classify ? 'classify' : t.match ? 'match' : 'tap');

let cache;
export function analyze(root = '.') {
  if (cache && cache.root === root) return cache;
  const cwd = (p) => `${root}/${p}`;
  const bucketOf = {}; // id du modèle -> paquet
  const kinds = {};
  const buckets = {}; // paquet -> { templates, fr, en }
  for (const subject of SUBJECTS) {
    const concepts = read(cwd(`content/${subject}/concepts.yaml`))?.concepts ?? [];
    const grade = Object.fromEntries(concepts.map((c) => [c.id, c.grade]));
    for (const t of read(cwd(`content/${subject}/templates.yaml`))?.templates ?? []) {
      if (!PAYLOAD.some((k) => k in t)) continue;
      const id = `${subject}.${grade[t.conceptId] ?? 'any'}`;
      bucketOf[t.id] = id;
      kinds[t.id] = kindOf(t);
      (buckets[id] ??= { subject, grade: grade[t.conceptId] ?? 'any', templates: [], fr: {}, en: {} }).templates.push(t);
    }
  }
  const ids = Object.keys(bucketOf);
  /** Paquet auquel appartient une chaîne (q.<id>, hint.<id>.n, solution.<id>, <id>.xxx), s'il y en a un. */
  const owner = (key) => {
    for (const p of ['q.', 'hint.', 'solution.', '']) {
      if (!key.startsWith(p)) continue;
      const rest = key.slice(p.length);
      const cut = rest.indexOf('.');
      for (const id of cut < 0 ? [rest] : [rest.slice(0, cut), rest]) if (id in bucketOf) return id;
    }
  };
  for (const [lang, files] of [['fr', STRING_FILES], ['en', EN_FILES]]) {
    for (const f of files) {
      for (const [key, value] of Object.entries(read(cwd(f))?.strings ?? {})) {
        const id = owner(key);
        if (id) buckets[bucketOf[id]][lang][key] = value;
      }
    }
  }
  cache = { root, bucketOf, kinds, buckets, ids };
  return cache;
}

/** Retire d'un fichier YAML déjà lu ce qui part dans les paquets. */
export function strip(file, data, root = '.') {
  const a = analyze(root);
  const norm = file.replace(/\\/g, '/');
  if (/content\/[a-z]+\/templates\.yaml$/.test(norm) && data?.templates) {
    return { ...data, templates: data.templates.map((t) => (t.id in a.bucketOf ? Object.fromEntries(Object.entries(t).filter(([k]) => !PAYLOAD.includes(k))) : t)) };
  }
  if (/content\/(i18n|[a-z]+)\/(fr|en)\.yaml$/.test(norm) && data?.strings) {
    const lazy = new Set(a.buckets && Object.values(a.buckets).flatMap((b) => [...Object.keys(b.fr), ...Object.keys(b.en)]));
    return { ...data, strings: Object.fromEntries(Object.entries(data.strings).filter(([k]) => !lazy.has(k))) };
  }
  return data;
}
