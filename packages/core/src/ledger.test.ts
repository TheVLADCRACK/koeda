import { describe, expect, it } from 'vitest';
import { driverRemaining, moneyTotals, orderNet, partnerBalance } from './ledger.ts';

// Exemple chiffré du CDC § 9 (XAF, sans décimales).
const example = [
  { status: 'delivered', amount: 13_900, fee: 1_000 }, // A — Powerbank, Jouvence
  { status: 'delivered', amount: 12_900, fee: 1_500 }, // B — Powerbank, Bonamoussadi
  { status: 'failed', amount: 0, fee: 1_000 }, // C — Écouteurs, Odza
  { status: 'cancelled', amount: 0, fee: 0 }, // D — Montre, Bastos
  { status: 'delivered', amount: 0, fee: 3_000, shipmentCost: 2_000 }, // E — Sac, expédition
];

describe('règles de calcul (CDC § 9)', () => {
  it('donne exactement 26 800 / 20 300 / 6 500 / 4 500', () => {
    const t = moneyTotals(example);
    expect(t.collected).toBe(26_800); // le livreur doit remettre
    expect(t.net).toBe(20_300); // l'agence doit au partenaire
    expect(t.revenue).toBe(6_500);
    expect(t.directCosts).toBe(2_000);
    expect(t.margin).toBe(4_500);
  });
  it('calcule le net de chaque issue', () => {
    expect(example.map(orderNet)).toEqual([12_900, 11_400, -1_000, 0, -3_000]);
    expect(orderNet({ status: 'cancelled', amount: 5_000, fee: 1_000 })).toBe(0); // annulée : rien facturé
    expect(orderNet({ status: 'in_progress', amount: 5_000, fee: 1_000 })).toBe(0);
  });
  it('déduit les pertes de la marge', () => {
    expect(moneyTotals(example, 2_000).margin).toBe(2_500);
  });
  it('tient le solde partenaire et le reste du livreur', () => {
    expect(partnerBalance(20_300, 20_300, 0)).toBe(0);
    expect(partnerBalance(-4_000, 0, 4_000)).toBe(0); // partenaire débiteur qui paie
    expect(partnerBalance(-4_000, 0, 0)).toBe(-4_000);
    expect(driverRemaining(148_400, 100_000, 0)).toBe(48_400);
    expect(driverRemaining(148_400, 146_400, 2_000)).toBe(0);
  });
  it('reste exact avec une devise à décimales (unités mineures)', () => {
    const t = moneyTotals([
      { status: 'delivered', amount: 1_999, fee: 350 }, // 19,99 − 3,50
      { status: 'failed', amount: 0, fee: 125 },
    ]);
    expect(t.net).toBe(1_524);
  });
});
