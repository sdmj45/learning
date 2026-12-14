/** Notation d'une lecture à voix haute : compare ce que la reconnaissance vocale a entendu à la phrase attendue. */

export const words = (text: string): string[] =>
  text
    .toLowerCase()
    .replace(/[’`]/g, "'")
    .replace(/[^a-z0-9' ]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

export interface WordResult {
  word: string;
  ok: boolean;
}
export interface Reading {
  words: WordResult[];
  ratio: number;
  /** 0 = rien entendu ; 1 à 3 sinon (toujours au moins une étoile pour l'effort). */
  stars: 0 | 1 | 2 | 3;
}

/** Plus longue sous-suite commune : un mot lu au bon endroit compte, un mot sauté ou en trop ne décale pas le reste. */
export function scoreReading(target: string, heard: string): Reading {
  const t = words(target);
  const h = words(heard);
  const dp = Array.from({ length: t.length + 1 }, () => new Array<number>(h.length + 1).fill(0));
  for (let i = t.length - 1; i >= 0; i--)
    for (let j = h.length - 1; j >= 0; j--) dp[i][j] = t[i] === h[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const ok = new Array<boolean>(t.length).fill(false);
  for (let i = 0, j = 0; i < t.length && j < h.length; ) {
    if (t[i] === h[j]) ok[i++] = (j++, true);
    else if (dp[i + 1][j] >= dp[i][j + 1]) i++;
    else j++;
  }
  const hit = ok.filter(Boolean).length;
  const ratio = t.length ? hit / t.length : 0;
  const stars = h.length === 0 ? 0 : ratio >= 0.9 ? 3 : ratio >= 0.6 ? 2 : 1;
  return { words: t.map((word, i) => ({ word, ok: ok[i] })), ratio, stars };
}
