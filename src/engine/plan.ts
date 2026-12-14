/**
 * Plan d'apprentissage d'un enfant. Règle : tout changement de contenu ou de plan
 * ne prend effet qu'après confirmation d'un parent ; ce que propose l'enfant reste « en attente ».
 */
export type PlanMode = 'standard' | 'custom';

export interface Proposal {
  conceptId: string;
  at: number;
}

/** Rythme par rapport à l'école : préparer à l'avance, suivre en même temps, ou revoir. */
export type Tier = 'preview' | 'sync' | 'review';

export interface School {
  /** Notions en cours à l'école (saisies par un parent, donc confirmées). */
  concepts: string[];
  tier: Tier;
}

export interface Plan {
  mode: PlanMode;
  /** Notions retenues en mode personnalisé (déjà confirmées par un parent). */
  concepts: string[];
  /** Souhaits de l'enfant, sans effet avant confirmation. */
  pending: Proposal[];
  /** Progression de l'école ; absente = on suit le parcours standard. */
  school?: School;
  /** Date du dernier bilan de plan confirmé par un parent. */
  reviewedAt?: number;
}

/** Démarrage à froid : parcours standard, rien de personnalisé. */
export const defaultPlan = (): Plan => ({ mode: 'standard', concepts: [], pending: [] });

export const planOf = (child: { plan?: Plan }): Plan => child.plan ?? defaultPlan();

export function setMode(plan: Plan, mode: PlanMode): Plan {
  return { ...plan, mode };
}

/** Choix direct du parent : c'est la confirmation. */
export function toggleConcept(plan: Plan, conceptId: string): Plan {
  const has = plan.concepts.includes(conceptId);
  return {
    ...plan,
    concepts: has ? plan.concepts.filter((c) => c !== conceptId) : [...plan.concepts, conceptId],
    pending: plan.pending.filter((p) => p.conceptId !== conceptId)
  };
}

/** L'enfant propose : aucun effet sur le parcours avant confirmation. */
export function propose(plan: Plan, conceptId: string, at: number): Plan {
  if (plan.concepts.includes(conceptId) || plan.pending.some((p) => p.conceptId === conceptId)) return plan;
  return { ...plan, pending: [...plan.pending, { conceptId, at }] };
}

/** Le parent accepte : la notion rejoint le plan et le mode devient personnalisé. */
export function confirm(plan: Plan, conceptId: string): Plan {
  if (!plan.pending.some((p) => p.conceptId === conceptId)) return plan;
  return {
    ...plan,
    mode: 'custom',
    concepts: plan.concepts.includes(conceptId) ? plan.concepts : [...plan.concepts, conceptId],
    pending: plan.pending.filter((p) => p.conceptId !== conceptId)
  };
}

export function reject(plan: Plan, conceptId: string): Plan {
  return { ...plan, pending: plan.pending.filter((p) => p.conceptId !== conceptId) };
}

/**
 * Notions actives pour recommander. Standard : tout le parcours du niveau.
 * Personnalisé : uniquement les notions confirmées (parcours standard si la liste est vide).
 */
export function activeConcepts(plan: Plan, standard: string[]): string[] {
  return plan.mode === 'custom' && plan.concepts.length ? plan.concepts : standard;
}

export function setSchool(plan: Plan, school: School | undefined): Plan {
  return { ...plan, school };
}

export function toggleSchoolConcept(plan: Plan, conceptId: string): Plan {
  const school = plan.school ?? { concepts: [], tier: 'sync' as Tier };
  const has = school.concepts.includes(conceptId);
  const concepts = has ? school.concepts.filter((c) => c !== conceptId) : [...school.concepts, conceptId];
  return { ...plan, school: concepts.length ? { ...school, concepts } : undefined };
}

export function setTier(plan: Plan, tier: Tier): Plan {
  return plan.school ? { ...plan, school: { ...plan.school, tier } } : plan;
}
