import type { Edge } from './select';
import type { School } from './plan';

/** Notions qui dépendent (directement ou non) de `ids` par prérequis. */
function closure(ids: string[], edges: Edge[], direction: 'up' | 'down'): Set<string> {
  const out = new Set<string>();
  const stack = [...ids];
  while (stack.length) {
    const id = stack.pop()!;
    for (const e of edges) {
      if (e.type !== 'prerequisite') continue;
      const [near, far] = direction === 'down' ? [e.from, e.to] : [e.to, e.from];
      if (near === id && !out.has(far)) (out.add(far), stack.push(far));
    }
  }
  return out;
}

/**
 * Ordre de priorité aligné sur l'école, à partir du parcours standard (`standard`, déjà ordonné) :
 * - sync : notions en cours à l'école, puis le reste ;
 * - preview : ce qui vient juste après (notions qui en dépendent), puis les notions en cours, puis le reste ;
 * - review : prérequis des notions en cours (à consolider), puis les notions en cours, puis le reste.
 * Sans progression saisie, l'ordre standard est conservé.
 */
export function schoolOrder(standard: string[], school: School | undefined, edges: Edge[]): string[] {
  if (!school || !school.concepts.length) return standard;
  const current = standard.filter((id) => school.concepts.includes(id));
  const after = closure(school.concepts, edges, 'down');
  const before = closure(school.concepts, edges, 'up');
  const pick = (set: (id: string) => boolean) => standard.filter((id) => set(id) && !current.includes(id));
  const lead =
    school.tier === 'preview' ? [...pick((id) => after.has(id)), ...current] : school.tier === 'review' ? [...pick((id) => before.has(id)), ...current] : current;
  const seen = new Set(lead);
  return [...lead, ...standard.filter((id) => !seen.has(id))];
}
