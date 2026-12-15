import { expect, it } from 'vitest';
import { prepare, rate } from '../src/lib/speech';

it('découpe en phrases, retire émojis et blancs', () => {
  expect(prepare('Quel est le périmètre ? Choisis la bonne réponse.')).toEqual(['Quel est le périmètre ?', 'Choisis la bonne réponse.']);
  expect(prepare('🍎 Combien de pommes ?')).toEqual(['Combien de pommes ?']);
  expect(prepare('Le chat ___ sur le toit.')).toEqual(['Le chat', 'sur le toit.']);
});
it('ne perd rien et ne produit pas de morceau vide', () => {
  for (const t of ['Oui.', '3 + 4 = ?', 'Lis : « bonjour » (salut) !', 'a'.repeat(30) + ', ' + 'b'.repeat(200)]) {
    const parts = prepare(t);
    expect(parts.length).toBeGreaterThan(0);
    expect(parts.every((p) => p.trim().length > 0)).toBe(true);
  }
});
it('débit : plus lent pour les petits, jamais robotique', () => {
  expect(rate('fr', true)).toBeLessThan(rate('fr', false));
  expect(rate('fr', true)).toBeGreaterThanOrEqual(0.75);
});

it('aucun symbole ne doit être lu à voix haute', () => {
  const samples = ['Complète : Le chat _ sur le toit.', 'Il fait *beau* / chaud…', 'Choisis (indice : un animal) la bonne réponse', 'a_b', '___', 'Trouve le mot : ... et # 3 | 4'];
  for (const t of samples) for (const p of prepare(t)) expect(p).not.toMatch(/[_*#|\\/…<>{}[\]]|\.{3}|\(/);
  expect(prepare('Complète : Le chat _ sur le toit.').join(' ')).not.toMatch(/_/);
  expect(prepare('Choisis (indice : un animal) la bonne réponse').join(' ')).not.toMatch(/indice/);
});
