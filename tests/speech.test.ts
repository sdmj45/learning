import { expect, it } from 'vitest';
import { echo, pickVoice, rate, spoken } from '../src/lib/speech';

const voice = (name: string, lang = 'fr-FR', localService = true) => ({ name, lang, localService });

it('préfère la voix la plus naturelle disponible', () => {
  const voices = [voice('Thomas'), voice('Google français', 'fr-FR', false), voice('Audrey (Premium)')];
  expect(pickVoice(voices)?.name).toBe('Audrey (Premium)');
  expect(pickVoice(voices.slice(0, 2))?.name).toBe('Google français');
  expect(pickVoice(voices.slice(0, 2), false)?.name).toBe('Thomas');
});

it('se rabat sur une voix française locale, sinon aucune', () => {
  expect(pickVoice([voice('X', 'fr-CA'), voice('Y', 'fr_FR')])?.name).toBe('Y');
  expect(pickVoice([voice('Alex', 'en-US')])).toBeUndefined();
});

it('lit les unités en toutes lettres', () => {
  expect(spoken('Un rectangle mesure 12 m de long et 1 cm de large.')).toBe(
    'Un rectangle mesure 12 mètres de long et 1 centimètre de large.'
  );
  expect(spoken('Une aire de 24 cm². Des carreaux de 1 cm².')).toBe(
    'Une aire de 24 centimètres carrés. Des carreaux de 1 centimètre carré.'
  );
  expect(spoken('Il y a 3 maisons.')).toBe('Il y a 3 maisons.');
});

it('parle plus lentement aux plus jeunes', () => {
  for (const lang of ['fr', 'en'] as const) expect(rate(lang, true)).toBeLessThan(rate(lang, false));
});

it('fait réentendre la réponse en anglais', () => {
  expect(echo('He ___ my brother.', 'is')).toBe('He is my brother.');
  expect(echo('red', '🔴')).toBe('red');
  expect(echo(undefined, 'apple')).toBe('apple');
});
