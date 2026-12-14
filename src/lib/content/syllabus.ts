import { z } from 'zod';
import subjectsYaml from '../../../content/syllabus/subjects.yaml';
import mathYaml from '../../../content/syllabus/math.yaml';
import { GRADES } from '../../engine/curriculum';
import type { CycleSubjects, SyllabusPack } from '../../engine/syllabus';

const id = z.string().min(1);
const cyclesSchema = z.strictObject({
  cycles: z.array(
    z.strictObject({
      cycle: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
      source: z.string().url(),
      note: z.string().optional(),
      subjects: z.array(z.strictObject({ id, label: z.string(), appSubject: id.optional() }))
    })
  )
});
const packSchema = z.strictObject({
  subject: id,
  sources: z.record(z.string(), z.string().url()),
  items: z.array(z.strictObject({ id, grade: z.enum(GRADES), domain: id, label: z.string(), ref: id, concept: id.optional() }))
});

export const cycleSubjects: CycleSubjects[] = cyclesSchema.parse(subjectsYaml).cycles;
export const syllabus: SyllabusPack[] = [packSchema.parse(mathYaml)];
