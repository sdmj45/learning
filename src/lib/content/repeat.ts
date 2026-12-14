import { z } from 'zod';
import yaml from '../../../content/english/repeat.yaml';
import { GRADES, gradeRank, type Grade } from '../../engine/curriculum';

const schema = z.strictObject({ sentences: z.array(z.strictObject({ id: z.string(), grade: z.enum(GRADES), text: z.string().min(3) })) });
export const sentences = schema.parse(yaml).sentences;
/** Phrases du niveau de l'enfant et des niveaux précédents, les plus récentes d'abord. */
export const sentencesFor = (grade: Grade) => sentences.filter((s) => gradeRank(s.grade) <= gradeRank(grade)).reverse();
