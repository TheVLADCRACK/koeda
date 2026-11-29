import { formatOrderNumber, nationalPhone } from '@koeda/core';
import { schema } from '@koeda/db';
import { and, asc, eq } from 'drizzle-orm';
import { inAgency, type Membership } from './membership';
import { currencyDecimals } from './network-data';

/** Valeurs d'une fiche de commande, telles que le formulaire (A-15) les affiche. */
export type OrderDraft = {
  partnerId: string;
  type: 'delivery' | 'shipment' | 'return';
  items: { label: string; quantity: number; productId?: string }[];
  amount: string;
  fee: string;
  shipmentCost: string;
  hour: number | null;
  place: string;
  phone: string;
  note: string;
};

/** Commande existante relue pour Modifier, Dupliquer ou Créer un retour (menu ⋯ du pipeline). */
export async function loadOrderDraft(m: Membership, userId: string, id: string) {
  const { orders: o, orderItems: oi } = schema;
  const found = await inAgency(m.agency.id, userId, async (tx) => {
    const [order] = await tx.select().from(o).where(and(eq(o.id, id), eq(o.agencyId, m.agency.id)));
    if (!order) return null;
    const items = await tx.select({ label: oi.label, quantity: oi.quantity, productId: oi.productId }).from(oi).where(eq(oi.orderId, id)).orderBy(asc(oi.position));
    return { order, items };
  });
  if (!found) return null;
  const { order, items } = found;
  const decimals = await currencyDecimals(m.agency.currencyCode);
  const major = (n: number) => String(n / 10 ** decimals);
  const draft: OrderDraft = {
    partnerId: order.partnerId,
    type: order.type as OrderDraft['type'],
    items: items.map((it) => ({ label: it.label, quantity: it.quantity, ...(it.productId && { productId: it.productId }) })),
    amount: major(order.amountToCollect),
    fee: major(order.fee),
    shipmentCost: order.shipmentCost === null ? '' : major(order.shipmentCost),
    hour: order.deliveryHour,
    place: order.place,
    phone: nationalPhone(order.customerPhone),
    note: order.note ?? '',
  };
  return { number: formatOrderNumber(m.agency.orderPrefix, order.number), status: order.status, draft };
}
