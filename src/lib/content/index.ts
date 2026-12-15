import englishActivities from '../../../content/english/activities.yaml';
import englishConcepts from '../../../content/english/concepts.yaml';
import englishTemplates from '../../../content/english/templates.yaml';
import frenchActivities from '../../../content/french/activities.yaml';
import frenchConcepts from '../../../content/french/concepts.yaml';
import frenchTemplates from '../../../content/french/templates.yaml';
import emcActivities from '../../../content/emc/activities.yaml';
import emcConcepts from '../../../content/emc/concepts.yaml';
import emcTemplates from '../../../content/emc/templates.yaml';
import geographyActivities from '../../../content/geography/activities.yaml';
import geographyConcepts from '../../../content/geography/concepts.yaml';
import geographyTemplates from '../../../content/geography/templates.yaml';
import chineseActivities from '../../../content/chinese/activities.yaml';
import chineseConcepts from '../../../content/chinese/concepts.yaml';
import chineseTemplates from '../../../content/chinese/templates.yaml';
import historyActivities from '../../../content/history/activities.yaml';
import historyConcepts from '../../../content/history/concepts.yaml';
import historyTemplates from '../../../content/history/templates.yaml';
import mathActivities from '../../../content/math/activities.yaml';
import mathConcepts from '../../../content/math/concepts.yaml';
import mathTemplates from '../../../content/math/templates.yaml';
import missionsYaml from '../../../content/missions.yaml';
import rewardsYaml from '../../../content/rewards.yaml';
import scienceActivities from '../../../content/science/activities.yaml';
import scienceConcepts from '../../../content/science/concepts.yaml';
import scienceTemplates from '../../../content/science/templates.yaml';
import { isOptional } from '../../engine/subjectPlan';
import { activitiesSchema, conceptsSchema, missionsSchema, rewardsSchema, templatesSchema } from './schema';

// Ajouter une matière : un dossier sous content/ et une ligne ici.
const packs = [
  [mathConcepts, mathTemplates, mathActivities],
  [frenchConcepts, frenchTemplates, frenchActivities],
  [geographyConcepts, geographyTemplates, geographyActivities],
  [emcConcepts, emcTemplates, emcActivities],
  [englishConcepts, englishTemplates, englishActivities],
  [scienceConcepts, scienceTemplates, scienceActivities],
  [historyConcepts, historyTemplates, historyActivities],
  [chineseConcepts, chineseTemplates, chineseActivities]
].map(([c, t, a]) => ({
  ...conceptsSchema.parse(c),
  templates: templatesSchema.parse(t).templates,
  ...activitiesSchema.parse(a)
}));

export const { missions } = missionsSchema.parse(missionsYaml);
export const subjects = packs.map((p) => p.subject.id);
export const concepts = {
  concepts: packs.flatMap((p) => p.concepts),
  edges: packs.flatMap((p) => p.edges)
};
/** Notions des matières obligatoires : le parcours standard et les listes de plan n'y mêlent pas les matières facultatives (chinois). */
export const coreConcepts = packs.filter((p) => !isOptional(p.subject.id)).flatMap((p) => p.concepts);
export const templates = packs.flatMap((p) => p.templates.map((t) => ({ ...t, version: p.version })));
export const { rules, points: pointRule } = rewardsSchema.parse(rewardsYaml);

export const objectives = packs.flatMap((p) => p.objectives);
export const activities = packs.flatMap((pack) =>
  pack.activities.map((a) => {
    const objective = pack.objectives.find((o) => o.id === a.objectiveId)!;
    const topicId = pack.concepts.find((c) => c.id === objective.conceptId)!.topicId;
    const domain = pack.topics.find((t) => t.id === topicId)!.parentId ?? topicId;
    const { conceptId, band, ageRange } = objective;
    return { ...a, conceptId, band, ageRange, domain, subject: pack.subject.id };
  })
);
export type Activity = (typeof activities)[number];
