/** Décor de saison de l'accueil, choisi d'après la date (aucune donnée enregistrée). */
export type Season = 'christmas' | 'snow' | 'pumpkin' | 'easter' | 'summer';

/** Dimanche de Pâques (algorithme grégorien anonyme). */
export function easter(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day);
}

const DAY = 86_400_000;

export function seasonOf(date: Date): Season | undefined {
  const y = date.getFullYear();
  const day = new Date(y, date.getMonth(), date.getDate()).getTime();
  const on = (m: number, d: number) => new Date(y, m - 1, d).getTime();
  const pasques = easter(y).getTime();
  if (day >= on(12, 1) || day <= on(1, 6)) return 'christmas';
  if (day >= on(1, 7) && day <= on(2, 28)) return 'snow';
  if (Math.abs(day - pasques) <= 10 * DAY) return 'easter';
  if (day >= on(10, 15) && day <= on(11, 3)) return 'pumpkin';
  if (day >= on(6, 21) && day <= on(8, 31)) return 'summer';
  return undefined;
}
