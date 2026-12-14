/** Avant Android 9, l'application installée par Chrome (WebAPK, format dex 039) plante au lancement. */
export const tooOld = (version: string) => {
  const major = parseInt(version, 10);
  return major > 0 && major < 9;
};

/** Version d'Android, ou chaîne vide. Le user-agent réduit de Chrome annonce toujours « 10 » : on demande la vraie. */
export async function androidVersion(): Promise<string> {
  const data = (navigator as Navigator & {
    userAgentData?: { platform: string; getHighEntropyValues(hints: string[]): Promise<{ platformVersion?: string }> };
  }).userAgentData;
  if (data) {
    if (data.platform !== 'Android') return '';
    const high = await data.getHighEntropyValues(['platformVersion']).catch(() => undefined);
    return high?.platformVersion ?? '';
  }
  return /Android (\d+(\.\d+)*)/.exec(navigator.userAgent)?.[1] ?? '';
}
