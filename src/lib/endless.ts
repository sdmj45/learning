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

export const isEndless = (id: string | undefined) => !!id && /^inf-\d+$/.test(id);
export const endlessLevelOf = (id: string) => Number(id.slice(ENDLESS_PREFIX.length));
export const endlessDifficulty = (level: number) => Math.min(MAX_DIFFICULTY, 1 + Math.floor((level - 1) / 2));

/** Écoliers : après la carte, on pioche dans les modèles de leur classe (dès le niveau 4, aussi dans ceux de la classe suivante). */
export function schoolPool(birthYear: number, level: number, schoolLevel?: string, prefs?: SubjectPrefs): string[] {
  const own = forAge(birthYear, schoolLevel, prefs);
  const next = level >= 4 ? forAge(birthYear - 1, undefined, prefs) : [];
  const ids = [...own, ...next].flatMap((a) => a.templates).filter((id) => !id.startsWith('toddler-'));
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

export function endlessActivity(level: number, pool?: string[]): Activity {
  return {
    id: `${ENDLESS_PREFIX}${level}`,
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
    subject: 'math'
  } as unknown as Activity;
}

/** Niveau à jouer : le premier dont 4 questions sur 5 n'ont pas encore été réussies. */
export function endlessLevel(attempts: Attempt[]): number {
  let level = 1;
  while (successes(`${ENDLESS_PREFIX}${level}`, attempts) >= needed(5)) level++;
  return level;
}
