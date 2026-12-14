/** « Voix seule » : segments où l'enfant n'a pas besoin de regarder l'écran et répond en parlant. */

/** Répartit les segments vocaux régulièrement : sur 10 questions à 20 %, 2 sont vocales. */
export const isVoiceTurn = (index: number, sharePct: number) => Math.floor(((index + 1) * sharePct) / 100) > Math.floor((index * sharePct) / 100);

const fold = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[’`]/g, "'")
    .replace(/[^a-z0-9' ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const UNITS: Record<string, number> = {
  zero: 0, un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12, treize: 13, quatorze: 14, quinze: 15, seize: 16, vingt: 20, trente: 30, quarante: 40, cinquante: 50, soixante: 60,
  one: 1, two: 2, three: 3, four: 4, five: 5, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90
};

/** Les nombres entendus, écrits en chiffres ou en lettres (français et anglais, jusqu'à quelques centaines). */
export function numbersIn(text: string): number[] {
  const t = fold(text).replace(/quatre vingts?/g, '80').replace(/\bet\b/g, ' ').replace(/(\d)\s*[,.]\s*(\d)/g, '$1.$2');
  const out: number[] = [];
  let run: number | null = null;
  const flush = () => {
    if (run !== null) out.push(run);
    run = null;
  };
  for (const tok of t.split(' ')) {
    if (/^\d+(\.\d+)?$/.test(tok)) {
      flush();
      out.push(Number(tok));
    } else if (tok in UNITS) {
      run = (run ?? 0) + UNITS[tok];
    } else if (tok === 'cent' || tok === 'cents' || tok === 'hundred') {
      run = (run && run > 0 ? run : 1) * 100;
    } else flush();
  }
  flush();
  return out;
}

/** Quelle réponse proposée l'enfant a-t-il dite ? Rend son rang, ou null si rien ou plusieurs correspondent. */
export function matchSpoken(heard: string, labels: string[]): number | null {
  const said = numbersIn(heard);
  const numeric = labels.map((l) => numbersIn(l)[0]);
  // Chemin numérique seulement si toutes les réponses écrites contiennent un chiffre (« un demi » reste du texte).
  if (said.length && labels.every((l) => /\d/.test(l))) {
    const hits = numeric.flatMap((n, i) => (said.includes(n) ? [i] : []));
    return hits.length === 1 ? hits[0] : null;
  }
  const h = ` ${fold(heard)} `;
  const hits = labels.flatMap((l, i) => (fold(l) && h.includes(` ${fold(l)} `) ? [i] : []));
  return hits.length === 1 ? hits[0] : null;
}
