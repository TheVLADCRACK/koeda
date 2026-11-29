// Règles de calcul de référence (CDC § 9). Montants en unités mineures (entiers) : aucun arrondi à faire ligne à ligne.

export type MoneyOrder = { status: string; amount: number; fee: number; shipmentCost?: number | null };

/** Ce que l'agence doit au partenaire pour une commande terminée. */
export function orderNet(o: MoneyOrder): number {
  if (o.status === 'delivered') return o.amount - o.fee;
  if (o.status === 'failed') return -o.fee;
  return 0; // annulée, ou pas encore terminée
}

/** Frais facturés au partenaire : livrées et échecs ; une annulation n'est jamais facturée. */
export const orderFee = (o: MoneyOrder) => (o.status === 'delivered' || o.status === 'failed' ? o.fee : 0);

/** Montant que le livreur a encaissé : seulement les commandes livrées. */
export const orderCollected = (o: MoneyOrder) => (o.status === 'delivered' ? o.amount : 0);

const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);

/** Totaux d'un relevé ou d'une journée (collecté, frais, net, revenus, dépenses directes, marge). */
export function moneyTotals(orders: MoneyOrder[], losses = 0) {
  const collected = sum(orders.map(orderCollected));
  const fees = sum(orders.map(orderFee));
  const directCosts = sum(orders.filter((o) => o.status === 'delivered').map((o) => o.shipmentCost ?? 0));
  return {
    collected,
    fees,
    net: sum(orders.map(orderNet)),
    revenue: fees,
    directCosts,
    margin: fees - directCosts - losses,
  };
}

/** Solde à reverser : Σ nets − reversements + paiements reçus (négatif = le partenaire doit à l'agence). */
export const partnerBalance = (nets: number, payouts: number, payments: number) => nets - payouts + payments;

/** Reste à remettre par le livreur : collecté (jours non soldés compris) − versements − écarts passés en perte. */
export const driverRemaining = (collected: number, handovers: number, losses: number) => collected - handovers - losses;
