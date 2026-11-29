import { describe, expect, it } from 'vitest';
import { formatMoney, parseAmount } from './money.ts';

describe('parseAmount', () => {
  it.each([
    ['13 900', 13900],
    ['13.900', 13900],
    ['13,900', 13900],
    ['12. 9 00 FCFA', 12900],
    ['12, 9 00 FCFA', 12900],
    ['13900F', 13900],
    ['13k', 13000],
    ['15 K', 15000],
    ['', null],
    ['gratuit', null],
  ])('XAF « %s » → %s', (input, expected) => expect(parseAmount(input, 0)).toBe(expected));

  it('garde les décimales des devises qui en ont', () => {
    expect(parseAmount('16,000', 2)).toBe(1600000); // « 16,000 » : séparateur de milliers
    expect(parseAmount('16 000.50', 2)).toBe(1600050);
    expect(parseAmount('12,5', 2)).toBe(1250);
  });
});

describe('formatMoney', () => {
  it('affiche selon la devise et la langue', () => {
    expect(formatMoney(16000, 'XAF', 0, 'fr').replace(/\s/g, ' ')).toBe('16 000 FCFA');
    expect(formatMoney(1600000, 'NGN', 2, 'en')).toBe('₦16,000.00');
  });

  it('n’affiche jamais un zéro négatif', () => {
    expect(formatMoney(-0, 'XAF', 0, 'fr')).not.toContain('-');
  });
});
