export type Stage = 'discover' | 'practise' | 'apply' | 'reverse' | 'challenge';
export type Mode = 'training' | 'mission' | 'challenge' | 'project';
export type ErrorType = 'confusion' | 'incomplete' | 'calculation' | 'unit' | 'reading' | 'other';
export type InputMethod = 'tap' | 'parent' | 'voice';
export type Unit = 'cm' | 'm' | 'cm²' | 'm²';

export interface ExerciseInstance {
  templateId: string;
  seed: number;
  params: Record<string, number | string>;
  contentVersion: string;
}

/** Événement immuable : unique source de vérité de l'état de l'apprenant. */
export interface Attempt {
  id: string;
  childId: string;
  conceptId: string;
  activityId: string;
  /** Identifie une présentation d'exercice : les nouveaux essais la partagent. */
  instanceId: string;
  exercise: ExerciseInstance;
  mode: Mode;
  stage: Stage;
  difficulty: number;
  answer: string;
  unit?: Unit;
  inputMethod: InputMethod;
  correct: boolean;
  hintsUsed: number;
  timeMs: number;
  errorType: ErrorType | null;
  explanationScore: number | null;
  at: number;
}

export type MasteryState = 'none' | 'discovering' | 'practising' | 'mastered' | 'consolidated';
export type Dimension = 'understanding' | 'method' | 'fluency' | 'application' | 'reasoning';

export interface Mastery {
  conceptId: string;
  state: MasteryState;
  dims: Record<Dimension, number | null>;
  evidenceCount: number;
  /** Score unifié 0–1 : exactitude récente, espacement et fraîcheur. Source unique pour recommandations et vue parent. */
  score: number;
  confidence: 'low' | 'medium' | 'high';
  nextReviewAt: number | null;
}
