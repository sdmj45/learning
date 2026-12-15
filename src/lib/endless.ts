import { needed, successes } from '../engine/journey';
import type { Attempt } from '../engine/types';
import type { Activity } from './content';
import { forAge } from './levels';
import { interactionOf } from '../modules';
import { rng } from '../modules/math-geometry/rng';
import type { SubjectPrefs } from '../engine/subjectPlan';

/** Niveaux sans fin (tout-petits) : générés à la demande, toujours un peu plus difficiles ; l'ancien parcours n'a donc jamais de « fin ». */
export const ENDLESS_PREFIX = 'inf-';
const TEMPLATES = ['toddler-count', 'toddler-compare', 'toddler-add', 'toddler-color', 'toddler-match'];
/** La difficulté (taille des nombres, nombre de formes) monte tous les deux niveaux jusqu'à ce plafond ; les niveaux continuent ensuite. */
export const MAX_DIFFICULTY = 6;

export const isEndless = (id: string | undefined) => !!id && /^inf-([a-z]+-)?\d+$/.test(id);
export const endlessLevelOf = (id: string) => Number(id.match(/(\d+)$/)![1]);
/** Matière d'un niveau sans fin propre à une île (« inf-math-3 »), sinon le mélange général (« inf-3 »). */
export const endlessSubject = (id: string) => id.match(/^inf-([a-z]+)-\d+$/)?.[1];
export const endlessId = (level: number, subject?: string) => `${ENDLESS_PREFIX}${subject ? `${subject}-` : ''}${level}`;
export const endlessDifficulty = (level: number) => Math.min(MAX_DIFFICULTY, 1 + Math.floor((level - 1) / 2));

/** Écoliers : après la carte, on pioche dans les modèles de leur classe (dès le niveau 4, aussi dans ceux de la classe suivante). */
export function schoolPool(birthYear: number, level: number, schoolLevel?: string, prefs?: SubjectPrefs, subject?: string): string[] {
  const own = forAge(birthYear, schoolLevel, prefs);
  const next = level >= 4 ? forAge(birthYear - 1, undefined, prefs) : [];
  const mine = [...own, ...next].filter((a) => !subject || a.subject === subject);
  // Les tout-petits gardent leurs modèles d'éveil quand l'île est choisie ; les écoliers ne les voient plus.
  const ids = mine.flatMap((a) => a.templates).filter((id) => !!subject || !id.startsWith('toddler-'));
  return [...new Set(ids)];
}

/**
 * Cinq modèles pour un niveau : on tourne entre les façons de répondre (toucher, glisser, ranger, associer, labyrinthe…)
 * en mélangeant chaque famille selon le numéro du niveau, pour que deux niveaux ne se ressemblent pas.
 */
export function diversePool(pool: string[], level: number, size = 5): string[] {
  const r = rng(level * 7919 + 13);
  const groups = new Map<string, string[]>();
  for (const id of pool) groups.set(interactionOf(id), [...(groups.get(interactionOf(id)) ?? []), id]);
  const lists = r.shuffle([...groups.values()].map((g) => r.shuffle(g)));
  const out: string[] = [];
  for (let round = 0; out.length < Math.min(size, pool.length); round++) {
    let added = false;
    for (const list of lists) {
      if (round < list.length && out.length < size) (out.push(list[round]), (added = true));
    }
    if (!added) break;
  }
  return out;
}

export function endlessActivity(level: number, pool?: string[], subject?: string): Activity {
  return {
    id: endlessId(level, subject),
    step: 1000 + level,
    objectiveId: 'o.compter',
    mode: 'training',
    stage: 'practise',
    difficulty: endlessDifficulty(level),
    templates: pool && pool.length ? diversePool(pool, level) : TEMPLATES,
    count: 5,
    conceptId: 'eveil.compter-5',
    band: 'extension',
    ageRange: pool && pool.length ? [7, 12] : [3, 7],
    domain: 'eveil',
    subject: subject ?? 'math'
  } as unknown as Activity;
}

/** Niveau à jouer : le premier dont 4 questions sur 5 n'ont pas encore été réussies (par île si `subject`). */
export function endlessLevel(attempts: Attempt[], subject?: string): number {
  let level = 1;
  while (successes(endlessId(level, subject), attempts) >= needed(5)) level++;
  return level;
}

/** Avancement vers le niveau suivant d'une île : réussites / réussites nécessaires (0 à 1). */
export function endlessProgress(attempts: Attempt[], subject?: string): number {
  return Math.min(1, successes(endlessId(endlessLevel(attempts, subject), subject), attempts) / needed(5));
}
