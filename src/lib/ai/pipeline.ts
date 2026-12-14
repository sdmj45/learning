import { findSensitive, type Recognize } from '../ocr';
import type { AiProvider, DiagnosisItem, DiagnosisRequest } from './provider';

export type UploadResult = { status: 'blocked'; hits: string[] } | { status: 'ok'; items: DiagnosisItem[] };

/**
 * Chaîne complète d'un envoi : OCR local d'abord ; si un mot sensible reste lisible, rien ne part.
 * Les mots trouvés sont rendus pour que le parent masque davantage, jamais l'image elle-même.
 */
export async function diagnoseUpload(input: {
  image: Blob;
  concepts: DiagnosisRequest['concepts'];
  words: string[];
  recognize: Recognize;
  provider: AiProvider;
}): Promise<UploadResult> {
  const hits = findSensitive(await input.recognize(input.image), input.words);
  if (hits.length) return { status: 'blocked', hits };
  return { status: 'ok', items: await input.provider.diagnose({ image: input.image, concepts: input.concepts }) };
}
