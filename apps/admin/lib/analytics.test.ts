import { describe, expect, it } from 'vitest';
import { mrrAt } from './analytics';

const DAY = 86_400_000;
describe('MRR (C-29)', () => {
  it('compte le prix mensuel des agences couvertes par un paiement, une fois chacune', () => {
    const t = Date.UTC(2026, 10, 15);
    const pays = [
      { agencyId: 'a', plan: 'pro', months: 1, amount: 19_900, at: t - 10 * DAY },
      { agencyId: 'b', plan: 'business', months: 12, amount: 383_040, at: t - 100 * DAY },
      { agencyId: 'c', plan: 'pro', months: 1, amount: 19_900, at: t - 40 * DAY }, // couverture terminée
      { agencyId: 'a', plan: 'business', months: 1, amount: 39_900, at: t - 1 * DAY }, // renouvellement : le plus récent compte
    ];
    const m = mrrAt(pays, t);
    expect([...m.keys()].sort()).toEqual(['a', 'b']);
    expect(m.get('a')).toBe(39_900);
    expect(m.get('b')).toBe(31_920);
  });
});
