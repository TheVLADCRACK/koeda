import { describe, expect, it } from 'vitest';
import { movementDeltas, stockLevels, stockState, storageCharges } from './stock.ts';

describe('stock (CDC § 8.8)', () => {
  it('fait suivre chaque article : réception, sortie, livraison, rendu', () => {
    const m = [
      movementDeltas('receipt', 10),
      movementDeltas('out', 3), // 3 commandes lancées
      movementDeltas('delivered', 2),
      movementDeltas('returned', 1), // un échec rapporté
      movementDeltas('loss', 1),
      movementDeltas('adjustment', -1),
    ].map((d) => ({ depotDelta: d.depot, driverDelta: d.driver }));
    expect(stockLevels(m, 2)).toEqual({ depot: 6, withDrivers: 0, available: 4 });
  });
  it('une perte chez le livreur ne touche pas l’étagère', () => {
    expect(movementDeltas('loss', 2, 'driver')).toEqual({ depot: 0, driver: -2 });
    expect(movementDeltas('count', 5)).toEqual({ depot: 0, driver: 0 });
  });
  it('affiche l’état du seuil', () => {
    expect(stockState(14, 5)).toBe('ok');
    expect(stockState(3, 3)).toBe('at');
    expect(stockState(2, 5)).toBe('below');
    expect(stockState(0, 0)).toBe('below');
  });
});

describe('frais de stockage', () => {
  it('compte un mois échu par anniversaire, au tarif du jour', () => {
    const fees = [
      { monthlyFee: 10_000, startsOn: '2026-08-01' },
      { monthlyFee: 15_000, startsOn: '2026-10-01' },
    ];
    expect(storageCharges(fees, '2026-11-21')).toEqual([
      { on: '2026-08-01', fee: 10_000 },
      { on: '2026-09-01', fee: 10_000 },
      { on: '2026-10-01', fee: 15_000 },
      { on: '2026-11-01', fee: 15_000 },
    ]);
  });
  it('gère la fin de mois et l’arrêt', () => {
    expect(storageCharges([{ monthlyFee: 5_000, startsOn: '2026-01-31' }], '2026-03-30').map((c) => c.on)).toEqual(['2026-01-31', '2026-02-28']);
    expect(storageCharges([{ monthlyFee: 5_000, startsOn: '2026-01-01' }, { monthlyFee: 0, startsOn: '2026-02-15' }], '2026-04-01')).toEqual([{ on: '2026-01-01', fee: 5_000 }, { on: '2026-02-01', fee: 5_000 }]);
    expect(storageCharges([], '2026-04-01')).toEqual([]);
  });
});
