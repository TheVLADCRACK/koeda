// Stock des partenaires (CDC § 8.8) : les quantités sont toujours la somme des mouvements.

export type MovementKind = 'receipt' | 'out' | 'delivered' | 'returned' | 'customer_return' | 'restitution' | 'loss' | 'adjustment' | 'count';

/** Effet d'un mouvement sur l'étagère (dépôt) et chez les livreurs. `quantity` > 0 ; l'ajustement est signé. */
export function movementDeltas(kind: MovementKind, quantity: number, lossAt: 'depot' | 'driver' = 'depot'): { depot: number; driver: number } {
  switch (kind) {
    case 'receipt':
    case 'customer_return':
      return { depot: quantity, driver: 0 };
    case 'out':
      return { depot: -quantity, driver: quantity };
    case 'delivered':
      return { depot: 0, driver: -quantity };
    case 'returned':
      return { depot: quantity, driver: -quantity };
    case 'restitution':
      return { depot: -quantity, driver: 0 };
    case 'loss':
      return lossAt === 'driver' ? { depot: 0, driver: -quantity } : { depot: -quantity, driver: 0 };
    case 'adjustment':
      return { depot: quantity, driver: 0 };
    case 'count':
      return { depot: 0, driver: 0 };
  }
}

/** Niveaux d'un produit : en dépôt, chez les livreurs, disponible (= dépôt − commandes en attente). */
export function stockLevels(movements: { depotDelta: number; driverDelta: number }[], pending = 0) {
  const depot = movements.reduce((a, m) => a + m.depotDelta, 0);
  const withDrivers = movements.reduce((a, m) => a + m.driverDelta, 0);
  return { depot, withDrivers, available: depot - pending };
}

/** État affiché (A-27) : sous le seuil, au seuil, correct. */
export const stockState = (available: number, threshold: number): 'below' | 'at' | 'ok' =>
  available < threshold || available <= 0 ? 'below' : available === threshold ? 'at' : 'ok';

/**
 * Frais de stockage échus (CDC § 8.2.1, § 9) : un par mois, à la date anniversaire du premier tarif,
 * au tarif en vigueur ce jour-là. Dates au format AAAA-MM-JJ ; un tarif à 0 arrête la facturation.
 */
export function storageCharges(fees: { monthlyFee: number; startsOn: string }[], today: string): { on: string; fee: number }[] {
  const rows = [...fees].sort((a, b) => a.startsOn.localeCompare(b.startsOn));
  if (!rows.length) return [];
  const [y0, m0, d0] = rows[0]!.startsOn.split('-').map(Number) as [number, number, number];
  const out: { on: string; fee: number }[] = [];
  for (let k = 0; k < 1200; k++) {
    const y = y0 + Math.floor((m0 - 1 + k) / 12);
    const m = ((m0 - 1 + k) % 12) + 1;
    const last = new Date(Date.UTC(y, m, 0)).getUTCDate(); // 31 janvier → 28/29 février
    const on = `${y}-${String(m).padStart(2, '0')}-${String(Math.min(d0, last)).padStart(2, '0')}`;
    if (on > today) break;
    const fee = rows.filter((r) => r.startsOn <= on).at(-1)!.monthlyFee;
    if (fee > 0) out.push({ on, fee });
  }
  return out;
}
