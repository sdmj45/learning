declare module 'virtual:packs' {
  export const bucketOf: Record<string, string>;
  export const kinds: Record<string, 'tap' | 'sort' | 'classify' | 'match'>;
  export const buckets: Record<string, { subject: string; grade: string }>;
  export const loaders: Record<string, () => Promise<{ default: { templates: Record<string, unknown>[]; fr: Record<string, string>; en: Record<string, string> } }>>;
}
