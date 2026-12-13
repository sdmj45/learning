import { describe, expect, it } from 'vitest';
import { addStroke, canExport, confirmMask, cropRect, emptyMask, MASK_COLOR, render, toImage, undo, validCrop, type Ctx } from '../src/lib/imageMask';

describe('cadrage', () => {
  it('accepte un rectangle dans n’importe quel sens et le limite à l’image', () => {
    expect(cropRect({ x: 80, y: 60 }, { x: 20, y: 10 }, 100, 100)).toEqual({ x: 20, y: 10, w: 60, h: 50 });
    expect(cropRect({ x: -10, y: -10 }, { x: 500, y: 500 }, 100, 80)).toEqual({ x: 0, y: 0, w: 100, h: 80 });
  });
  it('refuse un cadrage trop petit', () => {
    expect(validCrop(cropRect({ x: 5, y: 5 }, { x: 8, y: 9 }, 100, 100))).toBe(false);
    expect(validCrop(null)).toBe(false);
    expect(validCrop({ x: 0, y: 0, w: 40, h: 40 })).toBe(true);
  });
  it('convertit les coordonnées écran en coordonnées image', () => {
    expect(toImage({ x: 50, y: 25 }, { w: 100, h: 50 }, { w: 1000, h: 500 })).toEqual({ x: 500, y: 250 });
  });
});

describe('masque', () => {
  const stroke = { points: [{ x: 1, y: 1 }, { x: 5, y: 5 }], size: 20 };
  it('ajoute et annule des traits, un par un', () => {
    let m = addStroke(addStroke(emptyMask(), stroke), { ...stroke, size: 30 });
    expect(m.strokes).toHaveLength(2);
    m = undo(m);
    expect(m.strokes.map((s) => s.size)).toEqual([20]);
    expect(undo(undo(m)).strokes).toEqual([]);
  });
  it('l’export exige une confirmation, retirée à chaque modification', () => {
    let m = emptyMask();
    expect(canExport(m)).toBe(false);
    m = confirmMask(m, true);
    expect(canExport(m)).toBe(true);
    expect(canExport(addStroke(m, stroke))).toBe(false);
    expect(canExport(undo(confirmMask(addStroke(m, stroke), true)))).toBe(false);
  });
});

describe('rendu', () => {
  function fake() {
    const calls: string[] = [];
    const ctx = {
      globalAlpha: 0.3,
      filter: 'blur(4px)',
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 0,
      lineCap: 'butt',
      lineJoin: 'miter',
      drawImage: (...a: unknown[]) => calls.push(`draw:${a.slice(1).join(',')}`),
      beginPath: () => calls.push('begin'),
      moveTo: () => calls.push('move'),
      lineTo: () => calls.push('line'),
      arc: () => calls.push('arc'),
      fill: () => calls.push('fill'),
      stroke: () => calls.push(`stroke:${ctx.lineWidth}`)
    };
    return { ctx: ctx as unknown as Ctx, calls, raw: ctx };
  }
  it('dessine la zone recadrée seulement, puis les traits en aplat opaque sans flou', () => {
    const { ctx, calls, raw } = fake();
    let m = addStroke(emptyMask(), { points: [{ x: 1, y: 1 }, { x: 9, y: 9 }], size: 24 });
    m = addStroke(m, { points: [{ x: 4, y: 4 }], size: 10 });
    render(ctx, {}, { x: 10, y: 20, w: 100, h: 50 }, m);
    expect(calls[0]).toBe('draw:10,20,100,50,0,0,100,50');
    expect(calls).toContain('stroke:24');
    expect(calls).toContain('arc');
    expect(raw.globalAlpha).toBe(1);
    expect(raw.filter).toBe('none');
    expect(raw.fillStyle).toBe(MASK_COLOR);
    expect(raw.strokeStyle).toBe(MASK_COLOR);
  });
  it('un trait annulé n’est plus dessiné', () => {
    const { ctx, calls } = fake();
    const m = undo(addStroke(emptyMask(), { points: [{ x: 1, y: 1 }, { x: 2, y: 2 }], size: 24 }));
    render(ctx, {}, { x: 0, y: 0, w: 50, h: 50 }, m);
    expect(calls).toEqual(['draw:0,0,50,50,0,0,50,50']);
  });
});
