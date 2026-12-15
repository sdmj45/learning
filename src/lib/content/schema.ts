import { z } from 'zod';
import { GRADES } from '../../engine/curriculum';

const id = z.string().min(1);
const difficulty = z.number().int().min(1).max(6);

export const conceptsSchema = z.strictObject({
  version: z.string(),
  subject: z.strictObject({ id, kind: z.string(), defaultLocales: z.array(z.string()) }),
  topics: z.array(z.strictObject({ id, parentId: id.optional(), order: z.number() })),
  concepts: z.array(
    z.strictObject({ id, topicId: id, kind: z.enum(['comprehension', 'method', 'skill']), grade: z.enum(GRADES).optional() })
  ),
  edges: z.array(z.strictObject({ from: id, to: id, type: z.enum(['prerequisite', 'related', 'extends']) })),
  curriculumRefs: z.array(
    z.strictObject({ conceptId: id, system: z.string(), level: z.string(), refText: z.string(), verified: z.boolean() })
  )
});

export const templatesSchema = z.strictObject({
  templates: z.array(
    z.strictObject({
      id,
      conceptId: id,
      hints: z.number().int().min(1),
      /** Étapes de la solution rédigée (clés `solution.<id>.<n>`), pour les élèves lecteurs. */
      steps: z.number().int().min(1).optional(),
      // Modèles paramétrés (générateur en code) :
      range: z.tuple([z.number(), z.number()]).default([0, 0]),
      grow: z.number().default(0),
      // Modèles à questions déclaratives ; la première option est la bonne.
      items: z
        .array(
          z.strictObject({
            id,
            q: z.string().optional(),
            pic: z.string().optional(),
            word: z.string().optional(),
            /** Texte lu à voix haute (dictée) : n'est jamais affiché. */
            say: z.string().optional(),
            /** Écoute seule : le mot anglais n'est pas écrit à l'écran. */
            listen: z.boolean().optional(),
            options: z.array(z.string().min(1)).min(2)
          })
        )
        .min(1)
        .optional(),
      // Questions à glisser-déposer (voir src/modules/drag.ts).
      sort: z.array(z.strictObject({ id, q: z.string().optional(), cards: z.array(z.string().min(1)).min(2) })).min(1).optional(),
      classify: z
        .array(
          z.strictObject({
            id,
            q: z.string().optional(),
            bins: z.array(z.string().min(1)).min(2),
            cards: z.array(z.tuple([z.string().min(1), z.number().int().min(0)])).min(2),
            pick: z.number().int().min(2).optional()
          })
        )
        .min(1)
        .optional(),
      match: z
        .array(
          z.strictObject({
            id,
            q: z.string().optional(),
            pairs: z.array(z.tuple([z.string().min(1), z.string().min(1)])).min(2),
            pick: z.number().int().min(2).optional(),
            shadow: z.boolean().optional()
          })
        )
        .min(1)
        .optional()
    })
  )
});

export const activitiesSchema = z.strictObject({
  objectives: z.array(
    z.strictObject({
      id,
      conceptId: id,
      band: z.enum(['core', 'extension', 'advanced', 'competition']),
      ageRange: z.tuple([z.number(), z.number()]),
      minutes: z.number()
    })
  ),
  activities: z.array(
    z.strictObject({
      id,
      step: z.number().int(),
      /** Vague d'ajout : les nouveaux niveaux viennent après les anciens. */
      wave: z.number().int().min(1).default(1),
      objectiveId: id,
      mode: z.enum(['training', 'mission', 'challenge', 'project']),
      stage: z.enum(['discover', 'practise', 'apply', 'reverse', 'challenge']),
      difficulty,
      templates: z.array(id).min(1),
      count: z.number().int().min(1)
    })
  )
});

export const missionsSchema = z.strictObject({
  missions: z.array(z.strictObject({ id, emoji: z.string(), subject: z.string() }))
});

export const rewardsSchema = z.strictObject({
  points: z.strictObject({
    correct: z.number().int().min(0),
    wrong: z.number().int().min(0),
    legacy: z.strictObject({ correct: z.number().int().min(0), wrong: z.number().int().min(0), before: z.string() }).optional()
  }),
  rules: z.array(
    z.strictObject({
      id,
      trigger: z.enum(['attemptsInDay', 'correctAfterError', 'hardAttempts', 'correctWithoutHint', 'activeDays', 'solvedInstance']),
      threshold: z.number().int().min(1),
      reward: z.enum(['star', 'badge']),
      recognizes: z.string()
    })
  )
});

export const localeSchema = z.strictObject({ status: z.enum(['draft', 'reviewed']), strings: z.record(z.string(), z.string()) });
