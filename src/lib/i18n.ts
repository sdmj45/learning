import englishImmersion from '../../content/english/en.yaml';
import english from '../../content/english/fr.yaml';
import en from '../../content/i18n/en.yaml';
import fr from '../../content/i18n/fr.yaml';
import zh from '../../content/i18n/zh.yaml';
import emc from '../../content/emc/fr.yaml';
import geography from '../../content/geography/fr.yaml';
import french from '../../content/french/fr.yaml';
import science from '../../content/science/fr.yaml';
import history from '../../content/history/fr.yaml';
import { localeSchema } from './content/schema';

export const locales = {
  // Chaque matière apporte ses propres chaînes.
  fr: Object.assign({}, ...[fr, english, science, history, french, geography, emc].map((f) => localeSchema.parse(f).strings)) as Record<string, string>,
  en: Object.assign({}, ...[en, englishImmersion].map((f) => localeSchema.parse(f).strings)) as Record<string, string>,
  zh: localeSchema.parse(zh).strings
};
export type Locale = keyof typeof locales;

export function format(text: string, vars: Record<string, string | number> = {}): string {
  return text.replace(/\{(\w+)\}/g, (all, name) => String(vars[name] ?? all));
}

/** Le français sert de repli pour les langues encore incomplètes. */
export function t(key: string, vars?: Record<string, string | number>, locale: Locale = 'fr'): string {
  return format(locales[locale][key] ?? locales.fr[key] ?? key, vars);
}

/** Énoncé habillé selon l'intérêt de l'enfant (`q.x.football`) ; sans variante, l'énoncé neutre. */
export function themedKey(key: string, interest: string | undefined, locale: Locale = 'fr'): string {
  return interest && `${key}.${interest}` in locales[locale] ? `${key}.${interest}` : key;
}
