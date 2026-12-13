let manifest: Promise<Record<string, string>> | null = null;

/** Audio pré-généré s'il existe (npm run audio), sinon synthèse vocale du navigateur. */
export async function speak(text: string) {
  manifest ??= fetch('/audio/manifest.json')
    .then((r) => (r.ok ? r.json() : {}))
    .catch(() => ({}));
  const file = (await manifest)[text];
  if (file) {
    try {
      await new Audio(`/audio/${file}`).play();
      return;
    } catch {
      // lecture refusée ou fichier absent : on tente la synthèse
    }
  }
  if (!('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'fr-FR';
  u.rate = 0.9;
  speechSynthesis.speak(u);
}
