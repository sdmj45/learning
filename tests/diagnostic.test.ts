import { describe, expect, it } from 'vitest';
import { answerQuestion, diagnosticResult, nextQuestion, startDiagnostic } from '../src/engine/diagnostic';
import { buildLadders, probe } from '../src/lib/diagnostic';
import { validate } from '../src/modules';

/** Simule un enfant qui maîtrise les `known` premières notions d'une échelle. */
function run(size: number, known: number, budget = 12) {
  let d = startDiagnostic([{ id: 'L', concepts: Array.from({ length: size }, (_, i) => `c${i}`) }], budget);
  let q;
  while ((q = nextQuestion(d))) d = answerQuestion(d, q.ladderId, Number(q.conceptId.slice(1)) < known);
  return { d, ...diagnosticResult(d) };
}

describe('test d’entrée adaptatif', () => {
  it.each([0, 1, 4, 7, 11])('retrouve le seuil exact (%i notions acquises sur 11) en ≤ 4 questions', (known) => {
    const r = run(11, known);
    expect(r.known).toEqual(Array.from({ length: known }, (_, i) => `c${i}`));
    expect(r.d.asked).toBeLessThanOrEqual(4);
  });
  it('respecte le budget de questions', () => {
    expect(run(11, 5, 2).d.asked).toBe(2);
  });
  it('sans réponse, rien n’est jugé acquis', () => {
    expect(diagnosticResult(startDiagnostic([{ id: 'L', concepts: ['a', 'b'] }])).known).toEqual([]);
  });
  it('partage le budget entre les domaines', () => {
    let d = startDiagnostic([{ id: 'A', concepts: ['a1', 'a2', 'a3'] }, { id: 'B', concepts: ['b1'] }], 12);
    const seen = new Set<string>();
    let q;
    while ((q = nextQuestion(d))) (seen.add(q.ladderId), (d = answerQuestion(d, q.ladderId, true)));
    expect([...seen].sort()).toEqual(['A', 'B']);
  });
});

describe('échelles du contenu', () => {
  it('chaque notion sondée produit une question valide avec une bonne réponse', () => {
    const ladders = buildLadders('CM2');
    expect(ladders.length).toBeGreaterThanOrEqual(2);
    const total = ladders.flatMap((l) => l.concepts).length;
    expect(total).toBeGreaterThanOrEqual(10);
    for (const c of ladders.flatMap((l) => l.concepts)) {
      const { exercise } = probe(c, 7);
      expect(validate(exercise, '__wrong__').correct).toBe(false);
    }
  });
  it('un enfant de GS ne voit pas de notions de CM', () => {
    const ids = buildLadders('GS').flatMap((l) => l.concepts);
    expect(ids).not.toContain('geo.aire-rectangle');
    expect(ids).toContain('eveil.compter-5');
  });
});
