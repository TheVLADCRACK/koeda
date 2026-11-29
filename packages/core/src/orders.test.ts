import { describe, expect, it } from 'vitest';
import { formatOrderNumber, isUnusualAmount, localHour, remainingSlots } from './orders.ts';

describe('commandes', () => {
  it('numéro affiché', () => {
    expect(formatOrderNumber('AWA', 1)).toBe('AWA-00001');
    expect(formatOrderNumber('MTJ', 1254)).toBe('MTJ-01254');
  });

  it('créneaux restants (exemples du cahier)', () => {
    expect(remainingSlots(7)).toEqual([8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18]);
    expect(remainingSlots(13)).toEqual([14, 15, 16, 17, 18]);
    expect(remainingSlots(17)).toEqual([18]);
    expect(remainingSlots(18)).toEqual([]);
    expect(remainingSlots(3)).toHaveLength(12); // 7 h – 18 h
  });

  it('heure locale dans le fuseau de l’agence', () => {
    const d = new Date('2026-11-21T12:30:00Z');
    expect(localHour(d, 'Africa/Douala')).toBe(13);
    expect(localHour(d, 'Africa/Dakar')).toBe(12);
  });

  it('montants inhabituels', () => {
    expect(isUnusualAmount(50, 0)).toBe(true);
    expect(isUnusualAmount(0, 0)).toBe(false);
    expect(isUnusualAmount(13900, 0)).toBe(false);
    expect(isUnusualAmount(6_000_000, 0)).toBe(true);
  });
});
