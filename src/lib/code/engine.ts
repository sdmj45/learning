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
  /** Article du Code de la route (affiché dans la correction de l'examen). */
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

/** Examen blanc : 40 questions, 35 bonnes réponses, 20 s par question (ETG). La répartition officielle par thème n'est pas publiée : on suit la taille de chaque série (au moins 1 question par thème), puis on complète au hasard. */
export const EXAM_SECONDS = 20;
export function pickExam(questions: CodeQuestion[], seed: number, rule = { total: 40, pass: 35 }) {
  const byTheme = new Map<string, CodeQuestion[]>();
  for (const q of shuffle(questions, seed)) byTheme.set(q.theme, [...(byTheme.get(q.theme) ?? []), q]);
  const total = Math.min(rule.total, questions.length);
  const themes = [...byTheme.keys()];
  const quota = new Map<string, number>(themes.map((t) => [t, Math.min(1, byTheme.get(t)!.length)]));
  let left = total - [...quota.values()].reduce((a, b) => a + b, 0);
  // Plus fort reste : chaque thème reçoit sa part proportionnelle du reste.
  const room = (t: string) => byTheme.get(t)!.length - quota.get(t)!;
  while (left > 0) {
    const open = themes.filter((t) => room(t) > 0);
    if (!open.length) break;
    // Thème dont le quota est le plus en retard sur sa part (taille / total).
    const t = open.reduce((a, b) => (byTheme.get(b)!.length / (quota.get(b)! + 1) > byTheme.get(a)!.length / (quota.get(a)! + 1) ? b : a));
    quota.set(t, quota.get(t)! + 1);
    left--;
  }
  const picked = shuffle(themes.flatMap((t) => byTheme.get(t)!.slice(0, quota.get(t))), seed ^ 0x9e3779b9);
  return { questions: picked, pass: Math.ceil((picked.length * rule.pass) / rule.total) };
}

export interface QStat {
  /** Essais, erreurs, bonnes réponses d'affilée, dernier essai, prochaine révision. */
  n: number;
  w: number;
  streak: number;
  at: number;
  due: number;
}
export interface ExamRecord {
  at: number;
  score: number;
  total: number;
  pass: number;
  /** Par thème : [justes, total]. */
  themes?: Record<string, [number, number]>;
}
export interface Progress {
  /** Dernier résultat par question. */
  seen: Record<string, boolean>;
  stats: Record<string, QStat>;
  exams: ExamRecord[];
}
const DAY = 86_400_000;
/** Intervalles de révision selon les bonnes réponses d'affilée (1 j, 3 j) ; à 3 d'affilée la question sort du carnet d'erreurs. */
export const CLEAR_STREAK = 3;
const GAPS = [0, DAY, 3 * DAY];
export const emptyProgress = (): Progress => ({ seen: {}, stats: {}, exams: [] });
export const record = (p: Progress, id: string, ok: boolean, now = Date.now()): Progress => {
  const o = p.stats?.[id] ?? { n: 0, w: 0, streak: 0, at: 0, due: 0 };
  const streak = ok ? o.streak + 1 : 0;
  const stat: QStat = { n: o.n + 1, w: o.w + (ok ? 0 : 1), streak, at: now, due: now + (GAPS[streak] ?? 7 * DAY) };
  return { ...p, seen: { ...p.seen, [id]: ok }, stats: { ...(p.stats ?? {}), [id]: stat } };
};
export const recordExam = (p: Progress, e: ExamRecord): Progress => ({ ...p, exams: [...p.exams, e].slice(-60) });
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

/** Carnet d'erreurs : questions déjà ratées et pas encore réussies {CLEAR_STREAK} fois d'affilée ; à réviser d'abord celles dont l'échéance est passée, puis les plus souvent ratées. */
export const mistakeBook = (questions: CodeQuestion[], p: Progress, now = Date.now()) =>
  questions
    .filter((q) => {
      const s = p.stats?.[q.id];
      return !!s && s.w > 0 && s.streak < CLEAR_STREAK;
    })
    .map((q) => ({ q, s: p.stats[q.id], due: p.stats[q.id].due <= now }))
    .sort((a, b) => Number(b.due) - Number(a.due) || b.s.w - a.s.w || a.s.at - b.s.at);

/** Maîtrise d'un thème : part des questions dont la dernière réponse est juste, sur toute la série (0 si rien fait). */
export const themeMastery = (p: Progress, questions: CodeQuestion[], theme: string) => {
  const st = themeStats(p, questions, theme);
  return { ...st, pct: st.total ? Math.round((st.right / st.total) * 100) : 0, tried: st.done > 0 };
};
/** Thème le plus faible parmi ceux qui ont des questions : jamais vu = 0 %. */
export const weakestTheme = (p: Progress, questions: CodeQuestion[], themes: CodeTheme[]) =>
  themes
    .map((t) => ({ t, m: themeMastery(p, questions, t.id) }))
    .filter((x) => x.m.total > 0)
    .sort((a, b) => a.m.pct - b.m.pct || b.m.total - a.m.total)[0]?.t;

/** Examens blancs complets (toutes les questions posées), du plus ancien au plus récent. */
export const fullExams = (p: Progress, minTotal = 40) => p.exams.filter((e) => e.total >= minTotal);
/** Prêt à passer l'examen : les 5 derniers examens complets sont tous réussis. */
export const READY_COUNT = 5;
export const readiness = (p: Progress) => {
  const e = fullExams(p).slice(-READY_COUNT);
  const passed = e.filter((x) => x.score >= x.pass).length;
  return { ready: e.length >= READY_COUNT && passed === e.length, streak: trailingPasses(p), have: e.length };
};
const trailingPasses = (p: Progress) => {
  let n = 0;
  for (const e of [...fullExams(p)].reverse()) {
    if (e.score < e.pass) break;
    n++;
  }
  return n;
};
/** Meilleur score par jour (date locale AAAA-MM-JJ), pour la courbe. */
export const dailyBest = (p: Progress) => {
  const days = new Map<string, number>();
  for (const e of fullExams(p, 1)) {
    const d = new Date(e.at);
    const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    days.set(k, Math.max(days.get(k) ?? 0, e.score));
  }
  return [...days].map(([day, score]) => ({ day, score }));
};
/** Résultat par thème d'un examen terminé. */
export const examThemes = (log: { q: CodeQuestion; ok: boolean }[]) => {
  const out: Record<string, [number, number]> = {};
  for (const l of log) {
    const o = (out[l.q.theme] ??= [0, 0]);
    o[1]++;
    if (l.ok) o[0]++;
  }
  return out;
};

/** Fusion de deux progressions (appareils différents) : la réponse la plus récente l'emporte par question, examens réunis. */
export function mergeProgress(a: Partial<Progress> | undefined, b: Partial<Progress> | undefined): Progress {
  const x = { ...emptyProgress(), ...a };
  const y = { ...emptyProgress(), ...b };
  const stats: Record<string, QStat> = { ...x.stats };
  const seen: Record<string, boolean> = { ...x.seen };
  for (const [id, s] of Object.entries(y.stats ?? {})) if (!stats[id] || s.at > stats[id].at) { stats[id] = s; seen[id] = y.seen[id]; }
  for (const [id, v] of Object.entries(y.seen ?? {})) if (!(id in seen)) seen[id] = v;
  const exams = new Map<number, ExamRecord>();
  for (const e of [...(x.exams ?? []), ...(y.exams ?? [])]) exams.set(e.at, e);
  return { seen, stats, exams: [...exams.values()].sort((m, n) => m.at - n.at).slice(-60) };
}

/** Anciennes données (avant le carnet d'erreurs) : les fausses sans détail entrent dans le carnet. */
export function migrateProgress(p: Partial<Progress> | undefined, now = Date.now()): Progress {
  const out = { ...emptyProgress(), ...p };
  out.stats = { ...(out.stats ?? {}) };
  for (const [id, ok] of Object.entries(out.seen)) if (!(id in out.stats)) out.stats[id] = { n: 1, w: ok ? 0 : 1, streak: ok ? 1 : 0, at: 0, due: ok ? now : 0 };
  return out;
}
