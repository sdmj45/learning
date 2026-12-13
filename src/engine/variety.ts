/**
 * Choisit l'exercice le moins déjà vu : jamais vu d'abord, sinon le plus ancien.
 * `history` liste les clés déjà posées, de la plus ancienne à la plus récente.
 */
export function freshest<T>(draw: () => T, keyOf: (item: T) => string, history: string[], tries = 60): T {
  let best = draw();
  let bestAge = history.lastIndexOf(keyOf(best));
  for (let i = 1; i < tries && bestAge !== -1; i++) {
    const item = draw();
    const age = history.lastIndexOf(keyOf(item));
    if (age < bestAge) [best, bestAge] = [item, age];
  }
  return best;
}
