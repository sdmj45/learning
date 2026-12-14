import { describe, expect, it } from 'vitest';
import { activeConcepts, confirm, defaultPlan, propose, reject, setMode, toggleConcept } from '../src/engine/plan';

describe('plan et confirmation parentale', () => {
  it('démarre en mode standard', () => {
    expect(defaultPlan().mode).toBe('standard');
  });
  it('la proposition de l’enfant n’a aucun effet avant confirmation', () => {
    const p = propose(setMode(defaultPlan(), 'custom'), 'geo.surface', 1);
    expect(p.pending).toHaveLength(1);
    expect(activeConcepts(p, ['std'])).toEqual(['std']);
  });
  it('ne double pas une proposition', () => {
    const p = propose(defaultPlan(), 'x', 1);
    expect(propose(p, 'x', 2)).toBe(p);
  });
  it('la confirmation active la notion en mode personnalisé', () => {
    const p = confirm(propose(defaultPlan(), 'x', 1), 'x');
    expect(p).toEqual({ mode: 'custom', concepts: ['x'], pending: [] });
    expect(activeConcepts(p, ['std'])).toEqual(['x']);
  });
  it('le refus retire la proposition sans rien changer d’autre', () => {
    const p = reject(propose(defaultPlan(), 'x', 1), 'x');
    expect(p).toEqual(defaultPlan());
  });
  it('confirmer une notion non proposée est sans effet', () => {
    const p = defaultPlan();
    expect(confirm(p, 'x')).toBe(p);
  });
  it('le parent coche / décoche directement ; liste vide = parcours standard', () => {
    const on = toggleConcept(setMode(defaultPlan(), 'custom'), 'a');
    expect(activeConcepts(on, ['std'])).toEqual(['a']);
    expect(activeConcepts(toggleConcept(on, 'a'), ['std'])).toEqual(['std']);
  });
});
