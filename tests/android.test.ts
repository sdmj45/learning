import { describe, expect, it } from 'vitest';
import { tooOld } from '../src/lib/android';

describe('installation sur Android', () => {
  it('bloque Android 8 et antérieur seulement', () => {
    expect(['7.1.2', '8.0.0', '8.1'].map(tooOld)).toEqual([true, true, true]);
    expect(['9', '10', '14.0.0', ''].map(tooOld)).toEqual([false, false, false, false]);
  });
});
