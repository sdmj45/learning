import type { ErrorType, ExerciseInstance, Unit } from '../engine/types';
import { rng } from './math-geometry/rng';
import { templates as generators, type Template } from './math-geometry/templates';
import { quiz } from './quiz';
import { classifyQuiz, matchQuiz, sortQuiz } from './drag';
import { templates as toddlerTemplates } from './toddler';
import { templates as contentTemplates } from '../lib/content';

/** Générateurs en code, complétés par les modèles purement déclaratifs du contenu. */
const templates: Record<string, Template> = {
  ...generators,
  ...toddlerTemplates,
  ...Object.fromEntries(
    contentTemplates.flatMap((t) =>
      t.items ? [[t.id, quiz(t.id, t.items)]] : t.sort ? [[t.id, sortQuiz(t.id, t.sort)]] : t.classify ? [[t.id, classifyQuiz(t.id, t.classify)]] : t.match ? [[t.id, matchQuiz(t.id, t.match)]] : []
    )
  )
};

/** Façon de répondre à un modèle (toucher, glisser, ranger, associer…), pour varier les séries de questions. */
export const interactionOf = (id: string) => templates[id]?.interaction ?? (templates[id]?.cards ? 'sort' : 'tap');

export interface TemplateConfig {
  id: string;
  conceptId: string;
  range: [number, number];
  grow: number;
  hints: number;
}

export function generate(config: TemplateConfig, difficulty: number, seed: number, contentVersion: string): ExerciseInstance {
  const [min, max] = config.range;
  const params = templates[config.id].sample(rng(seed), min, max + config.grow * (difficulty - 1));
  return { templateId: config.id, seed, params, contentVersion };
}

export function view(exercise: ExerciseInstance) {
  const t = templates[exercise.templateId];
  const p = exercise.params;
  return {
    promptKey: t.promptKey?.(p) ?? `q.${exercise.templateId}`,
    params: p,
    figure: t.figure?.(p),
    apples: t.apples?.(p),
    choices: t.choices?.(p),
    pic: t.pic?.(p),
    interaction: t.interaction ?? 'tap',
    target: t.target?.(p),
    cards: t.cards?.(p),
    bins: t.bins?.(p),
    maze: t.maze?.(p),
    foreign: t.foreign?.(p),
    say: t.say?.(p),
    listen: t.listen?.(p) ?? false,
    units: t.units,
    key: exerciseKey(exercise)
  };
}

/** Identité d'une question, indépendante de l'ordre d'affichage (sûre pour les anciens contenus). */
export function exerciseKey(exercise: ExerciseInstance): string {
  const { templateId, params } = exercise;
  return `${templateId}:${templates[templateId]?.key?.(params) ?? JSON.stringify(params)}`;
}

/** Variables de la solution rédigée : paramètres, valeurs intermédiaires et réponse (`ans`). */
export function solutionVars(exercise: ExerciseInstance): Record<string, string | number> {
  const t = templates[exercise.templateId];
  const s = t.solve(exercise.params);
  const ans = 'choice' in s ? s.choice : `${s.value} ${s.unit ?? ''}`.trim();
  return { ...exercise.params, ...t.work?.(exercise.params), ans };
}

export type Verdict = { correct: true; errorType: null } | { correct: false; errorType: ErrorType };

/** Accepte « 12 », « 12,5 » ou « 12.5 » ; toute autre saisie vaut NaN. */
export function parseNumber(text: string): number {
  const s = text.trim().replace(',', '.');
  return /^\d+(\.\d+)?$/.test(s) ? Number(s) : NaN;
}

export function validate(exercise: ExerciseInstance, answer: string, unit?: Unit): Verdict {
  const t = templates[exercise.templateId];
  const solution = t.solve(exercise.params);
  const wrong = (errorType: ErrorType): Verdict => ({ correct: false, errorType });
  if ('choice' in solution) return answer === solution.choice ? { correct: true, errorType: null } : wrong('other');

  const value = parseNumber(answer);
  if (Number.isNaN(value)) return wrong('other');
  const same = (x: number) => Math.abs(x - value) < 1e-9;
  if (same(solution.value)) return unit === solution.unit ? { correct: true, errorType: null } : wrong('unit');
  const trap = t.traps?.(exercise.params).find(([x]) => same(x));
  if (trap) return wrong(trap[1]);
  return wrong(Math.abs(value - solution.value) <= 2 ? 'calculation' : 'other');
}
