/** Envoie au serveur le résumé de la semaine (totaux et matières, sans détail des réponses) pour le courriel hebdomadaire, si le parent l'a activé. */
import { betaApi } from './account.svelte';
import { childAttempts, db } from './db';
import { childRewards } from './stars';
import { subjectOf } from './subjectOf';
import { t } from './i18n';
import { weekSummary } from '../engine/weeklySummary';

const FLAG = 'couyaya.weekly';
const LAST = 'couyaya.weekly.at';
const EVERY = 12 * 3_600_000;

export const weeklyEnabled = () => localStorage.getItem(FLAG) === '1';
export const setWeeklyFlag = (on: boolean) => (on ? localStorage.setItem(FLAG, '1') : (localStorage.removeItem(FLAG), localStorage.removeItem(LAST)));

export async function pushWeekly(now = Date.now()) {
  const children = await db.children.toArray();
  const kids = await Promise.all(
    children.map(async (c) => {
      const attempts = await childAttempts(c.id);
      const before = attempts.filter((a) => a.at <= now - 7 * 86_400_000);
      return { name: c.displayName, attempts, stars: Math.max(0, childRewards(attempts).points - childRewards(before).points) };
    })
  );
  const summary = weekSummary(kids, subjectOf, (s) => t(`subject.${s}`, undefined, 'fr'), now);
  const r = await betaApi.reportPut(true, summary);
  if (r.ok) localStorage.setItem(LAST, String(now));
  return r.ok;
}

/** À l'ouverture de l'application : met le résumé à jour au plus toutes les 12 h. */
export async function pushWeeklyIfDue() {
  try {
    if (!weeklyEnabled() || Date.now() - Number(localStorage.getItem(LAST) ?? 0) < EVERY) return;
    await pushWeekly();
  } catch {
    /* hors connexion : à la prochaine ouverture */
  }
}
