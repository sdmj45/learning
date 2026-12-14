import { GRADES, cycleOf, gradeRank, type Cycle, type Grade } from './curriculum';

export interface SyllabusSubject {
  id: string;
  label: string;
  /** Matière de l'appli qui propose des exercices ; absent = pas encore. */
  appSubject?: string;
}
export interface CycleSubjects {
  cycle: Cycle;
  source: string;
  note?: string;
  subjects: SyllabusSubject[];
}
export interface SyllabusItem {
  id: string;
  /** Niveau précis ; absent = attendu valable pour tout le cycle. */
  grade?: Grade;
  cycle?: Cycle;
  /** true = repris de mémoire ou d'une source secondaire, à recouper avec le texte officiel. */
  unverified?: boolean;
  domain: string;
  label: string;
  ref: string;
  concept?: string;
}
export interface SyllabusPack {
  subject: string;
  sources: Record<string, string>;
  items: SyllabusItem[];
}

export const subjectsForGrade = (cycles: CycleSubjects[], grade: Grade) => cycles.find((c) => c.cycle === cycleOf(grade))?.subjects ?? [];

/** Attendus du niveau ; avec `upTo`, aussi ceux des niveaux précédents (parcours cumulé). */
export function itemsFor(pack: SyllabusPack, grade: Grade, upTo = false): SyllabusItem[] {
  const cycle = cycleOf(grade);
  return pack.items.filter((i) => {
    if (!i.grade) return !!i.cycle && (upTo ? i.cycle <= cycle : i.cycle === cycle);
    return upTo ? gradeRank(i.grade) <= gradeRank(grade) : i.grade === grade;
  });
}

export const coverage = (items: SyllabusItem[]) => ({ total: items.length, covered: items.filter((i) => i.concept).length });

export { GRADES };
