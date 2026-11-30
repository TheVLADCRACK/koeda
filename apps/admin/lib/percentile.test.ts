import { describe, expect, it } from 'vitest';
import { percentile } from './data';

describe('monitoring : centiles d’un histogramme (C-18)', () => {
  it('renvoie la borne haute de la case qui contient le centile', () => {
    // cases : ≤25, ≤50, ≤100, ≤200, ≤300, ≤500, ≤750, ≤1000, ≤2000, ≤5000, au-delà
    const b = [0, 10, 80, 5, 3, 2, 0, 0, 0, 0, 0];
    expect(percentile(b, 0.5)).toBe(100);
    expect(percentile(b, 0.95)).toBe(200);
    expect(percentile(Array(11).fill(0), 0.5)).toBeNull();
    expect(percentile([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 4], 0.5)).toBe(5000);
  });
});
