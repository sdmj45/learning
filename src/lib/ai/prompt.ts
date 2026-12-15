export interface PromptConcept {
  id: string;
  name: string;
}

/**
 * Consigne envoyée au modèle. Aucun nom, identifiant ni historique : seulement les notions du programme.
 * L'IA ne note pas les exercices ; elle indique seulement quelles notions semblent travaillées ou fragiles.
 */
export function buildPrompt(concepts: PromptConcept[]): string {
  return [
    "Tu aides un parent à choisir quoi faire travailler à un enfant, d'après une photo de devoir (prénoms et informations personnelles déjà masqués).",
    'Ne corrige pas et ne note pas. Repère seulement les notions de la liste que le devoir semble aborder, et indique si les réponses visibles paraissent solides (strong), fragiles (weak) ou si on ne peut pas savoir (unclear).',
    'Réponds uniquement par un tableau JSON : [{"conceptId": "...", "level": "strong|weak|unclear", "note": "une phrase courte"}].',
    "N'utilise que les identifiants de cette liste :",
    ...concepts.map((c) => `- ${c.id} : ${c.name}`)
  ].join('\n');
}

