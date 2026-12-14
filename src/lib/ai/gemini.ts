import { buildPrompt, parseDiagnosis, type AiProvider } from './provider';

const MODEL = import.meta.env.VITE_GEMINI_MODEL || 'gemini-flash-latest';

async function base64(image: Blob): Promise<string> {
  const bytes = new Uint8Array(await image.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

/** Gemini via l'API REST ; `fetcher` est injectable pour les tests (aucun appel réseau réel en test). */
export function gemini(apiKey: string, fetcher: typeof fetch = (...a) => fetch(...a)): AiProvider {
  return {
    name: 'gemini',
    async diagnose({ image, concepts }) {
      const body = {
        contents: [{ parts: [{ text: buildPrompt(concepts) }, { inline_data: { mime_type: image.type || 'image/png', data: await base64(image) } }] }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0 }
      };
      const response = await fetcher(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify(body)
      });
      if (!response.ok) throw new Error(`IA indisponible (${response.status})`);
      const json = (await response.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
      const text = json.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
      return parseDiagnosis(
        text,
        concepts.map((c) => c.id)
      );
    }
  };
}
