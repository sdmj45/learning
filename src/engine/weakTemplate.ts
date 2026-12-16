/** Choisit le type d'exercice (modèle) d'une activité : par défaut à tour de rôle, mais les types souvent ratés reviennent plus souvent. */
export interface Outcome {
  templateId: string;
  correct: boolean;
}

export const WEAK_SHARE = 0.4;
const WINDOW = 40;
const MIN_WRONG = 2;
const MIN_RATE = 0.4;

/** `recent` : premières réponses de l'enfant, de la plus ancienne à la plus récente ; `roll` : nombre aléatoire dans [0, 1). */
export function pickTemplate(ids: string[], index: number, recent: Outcome[], roll: number, last?: string): string {
  const picked = pickRaw(ids, index, recent, roll);
  // Jamais deux fois de suite le même type d'exercice quand il y en a plusieurs.
  if (ids.length > 1 && picked === last) return ids[(ids.indexOf(picked) + 1) % ids.length];
  return picked;
}

function pickRaw(ids: string[], index: number, recent: Outcome[], roll: number): string {
  const rotation = ids[index % ids.length];
  if (ids.length < 2) return rotation;
  const window = recent.filter((o) => ids.includes(o.templateId)).slice(-WINDOW);
  const weak = ids
    .map((id) => {
      const mine = window.filter((o) => o.templateId === id);
      return { id, wrong: mine.filter((o) => !o.correct).length, total: mine.length };
    })
    .filter((s) => s.wrong >= MIN_WRONG && s.wrong / s.total >= MIN_RATE);
  if (!weak.length || roll >= WEAK_SHARE) return rotation;
  let pick = (roll / WEAK_SHARE) * weak.reduce((sum, s) => sum + s.wrong, 0);
  for (const s of weak) if ((pick -= s.wrong) < 0) return s.id;
  return weak[weak.length - 1].id;
}

/** Questions précises ratées : celles dont la dernière première réponse était fausse (les plus anciennes d'abord). */
export function weakKeys(recent: { key: string; correct: boolean }[], limit = 12): string[] {
  const last = new Map<string, boolean>();
  for (const o of recent) {
    last.delete(o.key);
    last.set(o.key, o.correct);
  }
  return [...last].filter(([, ok]) => !ok).map(([key]) => key).slice(-limit);
}

export const WEAK_ITEM_SHARE = 0.3;
