import { describe, expect, it } from 'vitest';
import { DEFAULT_ASSUMPTIONS, simulate } from './simulator';

describe('simulate', () => {
  it('calcule encaissé, écarts et temps pour un mois type', () => {
    const r = simulate({ deliveriesPerDay: 50, avgAmount: 12000, drivers: 4, minutesPerEvening: 60, gapPercent: 1 }, DEFAULT_ASSUMPTIONS);
    expect(r.collected).toBe(50 * 12000 * 26); // 15 600 000
    expect(r.gapCost).toBe(156000);
    expect(r.hours).toBe(26);
    expect(r.timeCost).toBe(26 * 1500);
    expect(r.total).toBe(156000 + 39000);
    expect(r.explainable).toBe(78000);
    expect(r.perDriver).toBe(3900000);
  });
  it('borne les saisies absurdes et ne renvoie jamais NaN', () => {
    const r = simulate({ deliveriesPerDay: -5, avgAmount: Number.NaN, drivers: 0, minutesPerEvening: 99999, gapPercent: 400 });
    expect(r.collected).toBe(0);
    expect(r.perDriver).toBe(0);
    expect(r.hours).toBe(260);
    expect(Object.values(r).every(Number.isFinite)).toBe(true);
  });
});
