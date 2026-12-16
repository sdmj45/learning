/**
 * Choisit l'exercice le moins déjà vu : jamais vu d'abord, sinon le plus ancien.
 * `history` liste les clés déjà posées, de la plus ancienne à la plus récente.
 */
export function freshest<T>(draw: () => T, keyOf: (item: T) => string, history: string[], tries = 60, avoid?: ReadonlySet<string>): T {
  // Priorité : pas déjà fait aujourd'hui (`avoid`), puis jamais vu, puis le plus ancien.
  const rank = (item: T): [number, number] => {
    const key = keyOf(item);
    return [avoid?.has(key) ? 1 : 0, history.lastIndexOf(key)];
  };
  const less = (a: [number, number], b: [number, number]) => a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]);
  let best = draw();
  let bestRank = rank(best);
  for (let i = 1; i < tries && !(bestRank[0] === 0 && bestRank[1] === -1); i++) {
    const item = draw();
    const r = rank(item);
    if (less(r, bestRank)) [best, bestRank] = [item, r];
  }
  return best;
}
