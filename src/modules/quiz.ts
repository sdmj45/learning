import type { Template } from './math-geometry/templates';

export interface QuizItem {
  id: string;
  /** Clé de la consigne ; par défaut q.<modèle>. */
  q?: string;
  pic?: string;
  /** Mot ou phrase en anglais, affiché et lu avec une voix anglaise. */
  word?: string;
  /** Texte lu à voix haute (dictée), jamais affiché. */
  say?: string;
  /** Écoute seule : le mot n'est pas affiché. */
  listen?: boolean;
  options: string[];
}

/** Question à choix déclarative : la première option du contenu est la bonne réponse. */
export function quiz(templateId: string, items: QuizItem[]): Template {
  const item = (p: Record<string, number | string>) => items.find((i) => i.id === p.item)!;
  return {
    sample: (r) => {
      const chosen = r.pick(items);
      return { item: chosen.id, order: r.shuffle(chosen.options.map((_, i) => i)).join(',') };
    },
    solve: () => ({ choice: '0' }),
    key: (p) => String(p.item),
    promptKey: (p) => item(p).q ?? `q.${templateId}`,
    choices: (p) =>
      String(p.order)
        .split(',')
        .map((i) => {
        const o = item(p).options[Number(i)];
        return o.startsWith('/zh/') ? { id: i, pic: o } : { id: i, label: o };
      }),
    pic: (p) => item(p).pic,
    // La voix ne lit pas le trou : une courte pause à la place.
    foreign: (p) => item(p).word,
    say: (p) => item(p).say,
    listen: (p) => !!item(p).listen || !!item(p).say
  };
}
