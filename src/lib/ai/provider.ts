import { z } from 'zod';

/** Contrat d'un fournisseur d'IA : il ne reçoit qu'une image déjà masquée et la liste des notions possibles. */
export interface DiagnosisRequest {
  image: Blob;
  concepts: { id: string; name: string }[];
}
export interface DiagnosisItem {
  conceptId: string;
  level: 'strong' | 'weak' | 'unclear';
  note: string;
}
export interface AiProvider {
  name: string;
  diagnose(request: DiagnosisRequest): Promise<DiagnosisItem[]>;
}

/**
 * Consigne envoyée au modèle. Aucun nom, identifiant ni historique : seulement les notions du programme.
 * L'IA ne note pas les exercices ; elle indique seulement quelles notions semblent travaillées ou fragiles.
 */
export function buildPrompt(concepts: DiagnosisRequest['concepts']): string {
  return [
    "Tu aides un parent à choisir quoi faire travailler à un enfant, d'après une photo de devoir (prénoms et informations personnelles déjà masqués).",
    'Ne corrige pas et ne note pas. Repère seulement les notions de la liste que le devoir semble aborder, et indique si les réponses visibles paraissent solides (strong), fragiles (weak) ou si on ne peut pas savoir (unclear).',
    'Réponds uniquement par un tableau JSON : [{"conceptId": "...", "level": "strong|weak|unclear", "note": "une phrase courte"}].',
    "N'utilise que les identifiants de cette liste :",
    ...concepts.map((c) => `- ${c.id} : ${c.name}`)
  ].join('\n');
}

const itemSchema = z.object({ conceptId: z.string(), level: z.enum(['strong', 'weak', 'unclear']), note: z.string().default('') });

/** Lit la réponse du modèle : JSON invalide ou notions inconnues sont écartés, jamais devinés. */
export function parseDiagnosis(raw: string, allowed: string[]): DiagnosisItem[] {
  let data: unknown;
  try {
    data = JSON.parse(raw.trim().replace(/^```(?:json)?\s*|\s*```$/g, ''));
  } catch {
    throw new Error('Réponse de l’IA illisible');
  }
  const list = Array.isArray(data) ? data : [];
  const seen = new Set<string>();
  const items: DiagnosisItem[] = [];
  for (const entry of list) {
    const parsed = itemSchema.safeParse(entry);
    if (!parsed.success || !allowed.includes(parsed.data.conceptId) || seen.has(parsed.data.conceptId)) continue;
    seen.add(parsed.data.conceptId);
    items.push({ ...parsed.data, note: parsed.data.note.slice(0, 200) });
  }
  return items;
}

/** Réglages locaux : jamais exportés ni envoyés ; la clé reste dans cet appareil. */
const KEY = 'learnnest-ai-key';
const ON = 'learnnest-ai-on';
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export function aiSettings(store: Store | undefined = globalThis.localStorage, devKey: string | undefined = import.meta.env.VITE_GEMINI_API_KEY) {
  const key = () => store?.getItem(KEY) || devKey || '';
  return {
    key,
    /** L'IA reste désactivée tant qu'un parent ne l'a pas allumée ET qu'une clé existe. */
    enabled: () => store?.getItem(ON) === '1' && !!key(),
    setKey: (value: string) => (value.trim() ? store?.setItem(KEY, value.trim()) : store?.removeItem(KEY)),
    setEnabled: (on: boolean) => (on ? store?.setItem(ON, '1') : store?.removeItem(ON))
  };
}
