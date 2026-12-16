import { describe, expect, it } from 'vitest';
import { pickTemplate, type Outcome } from '../src/engine/weakTemplate';

const ids = ['a', 'b', 'c'];
const o = (templateId: string, correct: boolean): Outcome => ({ templateId, correct });

it('sans erreurs répétées : rotation habituelle', () => {
  expect(pickTemplate(ids, 4, [o('a', true), o('b', false)], 0)).toBe('b');
});

it('un type souvent raté revient plus souvent, mais pas à chaque fois', () => {
  const recent = [o('b', false), o('b', false), o('b', true), o('a', true), o('a', true)];
  expect(pickTemplate(ids, 0, recent, 0.1)).toBe('b');
  expect(pickTemplate(ids, 0, recent, 0.9)).toBe('a');
  const share = Array.from({ length: 100 }, (_, i) => pickTemplate(ids, 0, recent, i / 100)).filter((x) => x === 'b').length;
  expect(share).toBe(40);
});

it('un seul modèle, ou ancien problème noyé dans les réussites : pas de changement', () => {
  expect(pickTemplate(['a'], 3, [o('a', false), o('a', false)], 0)).toBe('a');
  const many = [o('b', false), o('b', false), ...Array.from({ length: 8 }, () => o('b', true))];
  expect(pickTemplate(ids, 1, many, 0)).toBe('b');
});

import { weakKeys } from '../src/engine/weakTemplate';
it('weakKeys : seules les questions dont la dernière première réponse est fausse', () => {
  expect(weakKeys([{ key: 'a', correct: false }, { key: 'b', correct: false }, { key: 'a', correct: true }])).toEqual(['b']);
  expect(weakKeys([{ key: 'a', correct: true }, { key: 'a', correct: false }])).toEqual(['a']);
});

describe('pas deux fois le même type de suite', () => {
  it('passe au type suivant si le tirage donne le même qu\'avant', () => {
    expect(pickTemplate(['a', 'b', 'c'], 0, [], 0.9, 'a')).toBe('b');
    expect(pickTemplate(['a', 'b', 'c'], 0, [], 0.9, 'c')).toBe('a');
    expect(pickTemplate(['a'], 0, [], 0.9, 'a')).toBe('a');
  });
});
