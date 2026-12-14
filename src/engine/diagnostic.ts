/**
 * Test d'entrée adaptatif : recherche dichotomique sur une échelle de notions ordonnées par difficulté
 * (une échelle par domaine). Une réussite place le seuil au-dessus, un échec en dessous.
 * Pur : aucune lecture de contenu ni d'interface ; l'appelant fournit les échelles.
 */
export interface Ladder {
  id: string;
  /** conceptId du plus facile au plus difficile. */
  concepts: string[];
}

export interface Diagnostic {
  ladders: LadderState[];
  /** Budget total de questions (10–15 minutes ≈ 12 questions). */
  budget: number;
  asked: number;
}

interface LadderState extends Ladder {
  /** Bornes de recherche : tout ce qui précède `lo` est acquis, tout ce qui suit `hi` ne l'est pas. */
  lo: number;
  hi: number;
  probe: number | null;
}

const mid = (lo: number, hi: number) => Math.floor((lo + hi) / 2);

export function startDiagnostic(ladders: Ladder[], budget = 12): Diagnostic {
  return {
    ladders: ladders
      .filter((l) => l.concepts.length)
      .map((l) => ({ ...l, lo: 0, hi: l.concepts.length - 1, probe: mid(0, l.concepts.length - 1) })),
    budget,
    asked: 0
  };
}

const open = (l: LadderState) => l.lo <= l.hi;

/** Prochaine question : l'échelle ayant le plus grand intervalle encore incertain. */
export function nextQuestion(d: Diagnostic): { ladderId: string; conceptId: string } | null {
  if (d.asked >= d.budget) return null;
  const candidates = d.ladders.filter(open);
  if (!candidates.length) return null;
  const l = candidates.reduce((best, x) => (x.hi - x.lo > best.hi - best.lo ? x : best));
  return { ladderId: l.id, conceptId: l.concepts[mid(l.lo, l.hi)] };
}

export function answerQuestion(d: Diagnostic, ladderId: string, correct: boolean): Diagnostic {
  return {
    ...d,
    asked: d.asked + 1,
    ladders: d.ladders.map((l) => {
      if (l.id !== ladderId || !open(l)) return l;
      const m = mid(l.lo, l.hi);
      return correct ? { ...l, lo: m + 1 } : { ...l, hi: m - 1 };
    })
  };
}

/** Carte initiale : acquis = sous le seuil de chaque échelle ; à travailler = le reste (échelles non terminées incluses, par prudence). */
export function diagnosticResult(d: Diagnostic): { known: string[]; unknown: string[] } {
  const known: string[] = [];
  const unknown: string[] = [];
  for (const l of d.ladders) l.concepts.forEach((c, i) => (i < l.lo ? known : unknown).push(c));
  return { known, unknown };
}
