import { curriculumOrder, gradeRank, type Grade } from '../engine/curriculum';
import type { Ladder } from '../engine/diagnostic';
import { activities, concepts, templates } from './content';
import { generate } from '../modules';

/** Le test d'entrée couvre la matière de départ ; chaque domaine (géométrie, éveil, calcul) forme une échelle. */
export const DIAGNOSTIC_SUBJECT = 'math';

const probeActivity = (conceptId: string) =>
  activities.filter((a) => a.subject === DIAGNOSTIC_SUBJECT && a.conceptId === conceptId).sort((a, b) => a.difficulty - b.difficulty)[0];

/** Échelles du niveau de l'enfant et du suivant, du plus facile au plus difficile. */
export function buildLadders(grade: Grade): Ladder[] {
  const limit = gradeRank(grade) + 1;
  const withActivity = concepts.concepts.filter((c) => c.grade && gradeRank(c.grade) <= limit && probeActivity(c.id));
  const ordered = curriculumOrder(withActivity, concepts.edges);
  const domain = new Map(activities.map((a) => [a.conceptId, a.domain]));
  const ladders = new Map<string, string[]>();
  for (const c of ordered) {
    const d = domain.get(c.id)!;
    ladders.set(d, [...(ladders.get(d) ?? []), c.id]);
  }
  return [...ladders].map(([id, list]) => ({ id, concepts: list }));
}

/** Question de sondage pour une notion ; la correction reste celle du validateur déterministe. */
export function probe(conceptId: string, seed: number) {
  const activity = probeActivity(conceptId);
  const config = templates.find((t) => t.id === activity.templates[0])!;
  return { activity, exercise: generate(config, activity.difficulty, seed, config.version) };
}
