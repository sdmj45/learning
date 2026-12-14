/** Contrôles de cohérence du paquet de cours, exécutés avant chaque build. */
export interface Pack {
  concepts: string[];
  edges: { from: string; to: string; type: string }[];
  templates: { id: string; conceptId: string; hints: number; steps?: number; items?: { id: string; q?: string; options: string[] }[] }[];
  objectives: { id: string; conceptId: string }[];
  activities: { id: string; objectiveId: string; templates: string[] }[];
}

export function findCycle(edges: Pack['edges']): string[] | null {
  const next = new Map<string, string[]>();
  for (const e of edges) if (e.type === 'prerequisite') next.set(e.from, [...(next.get(e.from) ?? []), e.to]);
  const done = new Set<string>();
  const visit = (node: string, path: string[]): string[] | null => {
    if (path.includes(node)) return [...path.slice(path.indexOf(node)), node];
    if (done.has(node)) return null;
    for (const to of next.get(node) ?? []) {
      const cycle = visit(to, [...path, node]);
      if (cycle) return cycle;
    }
    done.add(node);
    return null;
  };
  for (const node of next.keys()) {
    const cycle = visit(node, []);
    if (cycle) return cycle;
  }
  return null;
}

export function checkPack(pack: Pack, strings: Record<string, string>, implemented: string[]): string[] {
  const problems: string[] = [];
  const concepts = new Set(pack.concepts);
  const need = (key: string) => key in strings || problems.push(`traduction manquante : ${key}`);
  const ref = (ok: boolean, what: string) => ok || problems.push(`référence inconnue : ${what}`);

  for (const e of pack.edges) ref(concepts.has(e.from) && concepts.has(e.to), `arête ${e.from} → ${e.to}`);
  const cycle = findCycle(pack.edges);
  if (cycle) problems.push(`cycle de prérequis : ${cycle.join(' → ')}`);
  for (const c of pack.concepts) need(`concept.${c}`);

  for (const t of pack.templates) {
    ref(concepts.has(t.conceptId), `${t.id}.conceptId`);
    ref(!!t.items || implemented.includes(t.id), `générateur ${t.id}`);
    for (const item of t.items ?? []) {
      if (item.q) need(item.q);
      // Les options de la forme « a.b » sont des clés de traduction.
      for (const option of item.options) if (/^[a-z]{2}[.-][\w.-]+$/.test(option)) need(option);
      if (new Set(item.options).size !== item.options.length) problems.push(`options en double : ${t.id}.${item.id}`);
    }
    const itemIds = t.items?.map((i) => i.id) ?? [];
    if (new Set(itemIds).size !== itemIds.length) problems.push(`question en double : ${t.id}`);
    for (let i = 1; i <= t.hints; i++) need(`hint.${t.id}.${i}`);
    for (let i = 1; i <= (t.steps ?? 0); i++) need(`solution.${t.id}.${i}`);
    if (t.id !== 'shape-name' && !t.items?.every((i) => i.q)) need(`q.${t.id}`);
  }
  for (const [what, ids] of [
    ['notion', pack.concepts],
    ['modèle', pack.templates.map((t) => t.id)],
    ['activité', pack.activities.map((a) => a.id)]
  ] as const)
    if (new Set(ids).size !== ids.length) problems.push(`identifiant de ${what} en double`);
  for (const o of pack.objectives) ref(concepts.has(o.conceptId), `${o.id}.conceptId`);
  for (const a of pack.activities) {
    const objective = pack.objectives.find((o) => o.id === a.objectiveId);
    ref(!!objective, `${a.id}.objectiveId`);
    need(`act.${a.id}`);
    for (const id of a.templates) {
      const template = pack.templates.find((t) => t.id === id);
      ref(!!template, `${a.id} → ${id}`);
      // La maîtrise est rattachée à la notion : modèle et objectif doivent concorder,
      // sauf pour un tri qui mêle deux notions.
      if (template && objective && a.templates.length === 1) ref(template.conceptId === objective.conceptId, `${a.id} : notion de ${id}`);
    }
  }
  return problems;
}
