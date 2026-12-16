/** Code de la route : moteur pur (aucune E/S) — correction, tirage de l'examen blanc, progression. */
export type Lang = 'fr' | 'en' | 'zh';
export type L10n = Record<Lang, string>;
export interface CodeQuestion {
  id: string;
  theme: string;
  q: L10n;
  choices: L10n[];
  answers: number[];
  explain: L10n;
  /** Image facultative (chemin sous /code-img/). */
  img?: string;
  /** Article du Code de la route à vérifier (non affiché). */
  ref?: string;
  /** « pending » : généré par l'IA, pas encore relu ; non proposé dans l'app. */
  review?: 'pending';
}
export interface CodeTheme {
  id: string;
  name: L10n;
}
export interface CodePack {
  themes: CodeTheme[];
  questions: CodeQuestion[];
  exam: { total: number; pass: number };
}

/** Juste = exactement l'ensemble des bonnes réponses (ni plus, ni moins). */
export const isCorrect = (q: CodeQuestion, selected: number[]) => {
  const a = [...new Set(selected)].sort((x, y) => x - y);
  const b = [...q.answers].sort((x, y) => x - y);
  return a.length === b.length && a.every((v, i) => v === b[i]);
};

/** Mélange déterministe (mulberry32) : même graine, même ordre. */
export function shuffle<T>(list: readonly T[], seed: number): T[] {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Examen blanc : `total` questions tirées dans toutes les séries (moins s'il n'y en a pas assez) ; le seuil de réussite garde la même proportion (35/40). */
export function pickExam(questions: CodeQuestion[], seed: number, rule = { total: 40, pass: 35 }) {
  const picked = shuffle(questions, seed).slice(0, rule.total);
  return { questions: picked, pass: Math.ceil((picked.length * rule.pass) / rule.total) };
}

export interface Progress {
  /** Dernier résultat par question. */
  seen: Record<string, boolean>;
  exams: { at: number; score: number; total: number; pass: number }[];
}
export const emptyProgress = (): Progress => ({ seen: {}, exams: [] });
export const record = (p: Progress, id: string, ok: boolean): Progress => ({ ...p, seen: { ...p.seen, [id]: ok } });
export const recordExam = (p: Progress, e: Progress['exams'][number]): Progress => ({ ...p, exams: [...p.exams, e].slice(-20) });
export const themeStats = (p: Progress, questions: CodeQuestion[], theme: string) => {
  const ids = questions.filter((q) => q.theme === theme).map((q) => q.id);
  return { total: ids.length, done: ids.filter((i) => i in p.seen).length, right: ids.filter((i) => p.seen[i]).length };
};
/** Questions à retravailler : les dernières réponses fausses d'abord, puis celles jamais vues. */
export const practiceOrder = (questions: CodeQuestion[], p: Progress, theme: string, seed: number) => {
  const own = questions.filter((q) => q.theme === theme);
  const rank = (q: CodeQuestion) => (q.id in p.seen ? (p.seen[q.id] ? 2 : 0) : 1);
  return shuffle(own, seed).sort((a, b) => rank(a) - rank(b));
};
