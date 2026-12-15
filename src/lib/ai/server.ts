import { parseDiagnosis, type AiProvider } from './provider';

async function base64(image: Blob): Promise<string> {
  const bytes = new Uint8Array(await image.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

/** IA via le serveur Couyaya : la clé reste côté serveur, et seuls les comptes autorisés peuvent l'utiliser. */
export function serverAi(fetcher: typeof fetch = (...a) => fetch(...a)): AiProvider {
  return {
    name: 'couyaya-server',
    async diagnose({ image, concepts }) {
      const response = await fetcher('/api/ai/diagnose', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ image: await base64(image), mime: image.type || 'image/png', concepts })
      });
      const data = (await response.json().catch(() => ({}))) as { text?: string; error?: string };
      if (!response.ok) throw new Error(data.error ?? `IA indisponible (${response.status})`);
      return parseDiagnosis(data.text ?? '', concepts.map((c) => c.id));
    }
  };
}
