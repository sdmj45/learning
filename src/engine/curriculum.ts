import type { Edge } from './select';

/** Niveaux du programme officiel français ; le rang sert à ordonner. */
export const GRADES = ['PS', 'MS', 'GS', 'CP', 'CE1', 'CE2', 'CM1', 'CM2', '6e', '5e', '4e', '3e'] as const;
export type Grade = (typeof GRADES)[number];
/** Niveaux proposés dans les listes : la 6e s'ouvre (exercices de collège de base) ; 5e à 3e restent fermées, ramenées à CM2. */
export const PICKABLE = ['PS', 'MS', 'GS', 'CP', 'CE1', 'CE2', 'CM1', 'CM2', '6e'] as const;
export const pickable = (level: string | undefined) => {
  const g = GRADES.find((x) => x.toLowerCase() === (level ?? '').trim().toLowerCase());
  return g ? (PICKABLE as readonly string[]).includes(g) ? g : 'CM2' : '';
};
export type Cycle = 1 | 2 | 3 | 4;

export const gradeRank = (g: Grade) => GRADES.indexOf(g);

/** Cycles : 1 = maternelle, 2 = CP–CE2, 3 = CM1–6e, 4 = 5e–3e. */
export function cycleOf(g: Grade): Cycle {
  const r = gradeRank(g);
  return r <= gradeRank('GS') ? 1 : r <= gradeRank('CE2') ? 2 : r <= gradeRank('6e') ? 3 : 4;
}

/** Niveau de l'enfant : saisie explicite (« CE1 »), sinon déduit de l'âge (5 ans → GS, 6 → CP…). */
export function gradeOf(child: { birthYear: number; schoolLevel?: string; grade?: Grade }, year = new Date().getFullYear()): Grade {
  if (child.grade) return child.grade;
  const typed = GRADES.find((g) => g.toLowerCase() === (child.schoolLevel ?? '').trim().toLowerCase());
  if (typed) return (PICKABLE as readonly string[]).includes(typed) ? typed : 'CM2';
  const age = year - child.birthYear;
  return GRADES[Math.min(Math.max(age - 3, 0), GRADES.length - 1)];
}

export interface TaggedConcept {
  id: string;
  grade?: Grade;
}

/**
 * Ordre du programme : par niveau, puis les prérequis avant ce qui en dépend (tri topologique stable).
 * Les notions sans niveau passent en dernier.
 */
export function curriculumOrder<T extends TaggedConcept>(concepts: T[], edges: Edge[]): T[] {
  const rank = (c: T) => (c.grade ? gradeRank(c.grade) : GRADES.length);
  const byId = new Map(concepts.map((c) => [c.id, c]));
  const pre = new Map<string, string[]>();
  for (const e of edges) if (e.type === 'prerequisite' && byId.has(e.from) && byId.has(e.to)) pre.set(e.to, [...(pre.get(e.to) ?? []), e.from]);
  const sorted = [...concepts].sort((a, b) => rank(a) - rank(b));
  const out: T[] = [];
  const seen = new Set<string>();
  const visit = (c: T) => {
    if (seen.has(c.id)) return;
    seen.add(c.id);
    for (const id of pre.get(c.id) ?? []) visit(byId.get(id)!);
    out.push(c);
  };
  sorted.forEach(visit);
  return out;
}

/** Parcours standard : notions du niveau de l'enfant et des niveaux précédents, dans l'ordre du programme. */
export function standardPath<T extends TaggedConcept>(concepts: T[], edges: Edge[], grade: Grade): T[] {
  return curriculumOrder(concepts, edges).filter((c) => !c.grade || gradeRank(c.grade) <= gradeRank(grade));
}
