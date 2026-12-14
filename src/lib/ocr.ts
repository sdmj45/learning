/**
 * Garde-fou avant tout envoi : on lit le texte de l'image retraitée (OCR local, dans le navigateur)
 * et on refuse l'envoi si un mot sensible enregistré (prénom, école, classe…) y apparaît encore.
 */
const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const tokens = (s: string) => fold(s).split(/[^a-z0-9]+/).filter(Boolean);
const MIN = 3;

function distance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const keep = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = keep;
    }
  }
  return row[b.length];
}

/** Mots sensibles trouvés dans le texte lu. Tolère un caractère mal lu pour les mots d'au moins 5 lettres. */
export function findSensitive(text: string, words: string[]): string[] {
  const seen = tokens(text);
  const compact = seen.join('');
  const hits = new Set<string>();
  for (const word of words) {
    const parts = [...new Set([fold(word).replace(/[^a-z0-9]/g, ''), ...tokens(word)])].filter((p) => p.length >= MIN);
    if (parts.some((p) => compact.includes(p) || (p.length >= 5 && seen.some((s) => Math.abs(s.length - p.length) <= 1 && distance(s, p) <= 1)))) hits.add(word);
  }
  return [...hits];
}

/** Liste à surveiller : prénoms des enfants, plus les mots saisis par un parent (école, classe, ville…). */
export const sensitiveWords = (childNames: string[], extra: string[] = []) => [...new Set([...childNames, ...extra].map((w) => w.trim()).filter((w) => w.length >= MIN))];

export type Recognize = (image: Blob) => Promise<string>;

/** OCR réel (Tesseract.js, chargé à la demande). Les modèles de langue se téléchargent à la première utilisation. */
export const recognizeLocally: Recognize = async (image) => {
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker(['fra', 'eng']);
  try {
    return (await worker.recognize(image)).data.text;
  } finally {
    await worker.terminate();
  }
};
