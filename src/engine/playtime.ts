export interface PlayState {
  playMs: number;
  lastPlayAt: number;
  lockedUntil: number;
}

export interface PlayRule {
  playMin: number;
  breakMin: number;
}

/**
 * Compte le temps de jeu et déclenche la pause. Une absence au moins aussi longue
 * que la pause remet le compteur à zéro.
 */
export function tick(state: PlayState, rule: PlayRule, now: number, elapsedMs: number): PlayState {
  if (state.lockedUntil > now) return state;
  const rested = now - state.lastPlayAt >= rule.breakMin * 60_000;
  const playMs = (rested ? 0 : state.playMs) + elapsedMs;
  if (playMs < rule.playMin * 60_000) return { playMs, lastPlayAt: now, lockedUntil: 0 };
  return { playMs: 0, lastPlayAt: now, lockedUntil: now + rule.breakMin * 60_000 };
}

/** Moments où l'on prévient l'enfant, en secondes avant la pause. */
export const WARNINGS = [120, 30];

/**
 * Seuil d'alerte franchi entre deux affichages ; à l'arrivée sur la page (before absent),
 * on prévient s'il reste déjà peu de temps.
 */
export function warning(before: number | undefined, left: number): number | undefined {
  if (left <= 0) return;
  return [...WARNINGS].reverse().find((w) => left <= w && (before === undefined || before > w));
}
