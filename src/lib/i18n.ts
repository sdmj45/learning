import englishImmersion from '../../content/english/en.yaml';
import english from '../../content/english/fr.yaml';
import en from '../../content/i18n/en.yaml';
import fr from '../../content/i18n/fr.yaml';
import zh from '../../content/i18n/zh.yaml';
import emc from '../../content/emc/fr.yaml';
import chinese from '../../content/chinese/fr.yaml';
import chineseZh from '../../content/chinese/zh.yaml';
import geography from '../../content/geography/fr.yaml';
import french from '../../content/french/fr.yaml';
import science from '../../content/science/fr.yaml';
import history from '../../content/history/fr.yaml';
import { localeSchema } from './content/schema';

export const locales = {
  // Chaque matière apporte ses propres chaînes.
  fr: Object.assign({}, ...[fr, english, science, history, french, geography, emc, chinese].map((f) => localeSchema.parse(f).strings)) as Record<string, string>,
  en: Object.assign({}, ...[en, englishImmersion].map((f) => localeSchema.parse(f).strings)) as Record<string, string>,
  // Le cours de chinois parle chinois : consignes, indices, retours.
  zh: Object.assign({}, ...[zh, chineseZh].map((f) => localeSchema.parse(f).strings)) as Record<string, string>
};
export type Locale = keyof typeof locales;

/** `{n}` insère une valeur ; `{n|réponse|réponses}` choisit le singulier pour 0 et 1 (règle française : « 0 réponse », « 1 réponse »). */
export function format(text: string, vars: Record<string, string | number> = {}): string {
  return text
    .replace(/\{(\w+)\|([^|}]*)\|([^}]*)\}/g, (all, name, one, many) => (name in vars ? (Number(vars[name]) < 2 ? one : many) : all))
    .replace(/\{(\w+)\}/g, (all, name) => String(vars[name] ?? all));
}

/** Charge à la demande les chaînes de l'espace parents (anglais/chinois) : les pages enfant n'en paient pas le poids. */
export async function loadParentLang(): Promise<void> {
  const code = parentLang();
  if (code === 'fr' || locales[code]['p.title']) return;
  const file = code === 'en' ? await import('../../content/i18n/parent-en.yaml') : await import('../../content/i18n/parent-zh.yaml');
  Object.assign(locales[code], localeSchema.parse(file.default).strings);
}

export const PARENT_LANGS: { code: Locale; label: string }[] = [
  { code: 'fr', label: 'Français' },
  { code: 'en', label: 'English' },
  { code: 'zh', label: '中文' }
];
const LANG_KEY = 'couyaya.parentLang';

/** Langue choisie pour l'espace parents (français par défaut). Les pages enfant restent toujours en français. */
export function parentLang(): Locale {
  try {
    const stored = localStorage.getItem(LANG_KEY);
    return stored === 'en' || stored === 'zh' ? stored : 'fr';
  } catch {
    return 'fr';
  }
}
export const setParentLang = (code: Locale) => localStorage.setItem(LANG_KEY, code);

/** Langue par défaut de `t` : celle des parents sur les pages /parent et /admin, sinon le français. */
function ambient(): Locale {
  return typeof location !== 'undefined' && /^\/(parent|admin)(\/|$)/.test(location.pathname) ? parentLang() : 'fr';
}

/** Le français sert de repli pour les langues encore incomplètes. */
export function t(key: string, vars?: Record<string, string | number>, locale?: Locale): string {
  const l = locale ?? ambient();
  return format(locales[l][key] ?? locales.fr[key] ?? key, vars);
}

/** Énoncé habillé selon l'intérêt de l'enfant (`q.x.football`) ; sans variante, l'énoncé neutre. */
export function themedKey(key: string, interest: string | undefined, locale: Locale = 'fr'): string {
  return interest && `${key}.${interest}` in locales[locale] ? `${key}.${interest}` : key;
}
