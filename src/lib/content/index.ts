import activitiesYaml from '../../../content/math/activities.yaml';
import conceptsYaml from '../../../content/math/concepts.yaml';
import templatesYaml from '../../../content/math/templates.yaml';
import rewardsYaml from '../../../content/rewards.yaml';
import { activitiesSchema, conceptsSchema, rewardsSchema, templatesSchema } from './schema';

export const concepts = conceptsSchema.parse(conceptsYaml);
export const { templates } = templatesSchema.parse(templatesYaml);
const acts = activitiesSchema.parse(activitiesYaml);
export const { rules } = rewardsSchema.parse(rewardsYaml);

export const objectives = acts.objectives;
export const activities = acts.activities.map((a) => {
  const objective = objectives.find((o) => o.id === a.objectiveId)!;
  const topicId = concepts.concepts.find((c) => c.id === objective.conceptId)!.topicId;
  const domain = concepts.topics.find((t) => t.id === topicId)!.parentId ?? topicId;
  return { ...a, conceptId: objective.conceptId, band: objective.band, ageRange: objective.ageRange, domain };
});
export type Activity = (typeof activities)[number];
