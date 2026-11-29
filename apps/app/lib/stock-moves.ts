import { movementDeltas, uuidv7, type MovementKind } from '@koeda/core';
import { schema, type Tx } from '@koeda/db';
import { and, eq, inArray, isNotNull, sql } from 'drizzle-orm';

type Ctx = { tx: Tx; agencyId: string; userId: string | null }; // null : action du livreur (pas de compte utilisateur)

/** Lignes de commande reliées au catalogue (partenaires avec stock). */
async function stockItems(tx: Tx, orderIds: string[]) {
  const oi = schema.orderItems;
  if (!orderIds.length) return [];
  return tx
    .select({ orderId: oi.orderId, productId: oi.productId, quantity: oi.quantity })
    .from(oi)
    .where(and(inArray(oi.orderId, orderIds), isNotNull(oi.productId)));
}

async function write(ctx: Ctx, kind: MovementKind, rows: { orderId: string; productId: string | null; quantity: number }[], driverId: string | null, sign = 1) {
  if (!rows.length) return;
  await ctx.tx.insert(schema.stockMovements).values(
    rows.map((r) => {
      const d = movementDeltas(kind, r.quantity);
      return { id: uuidv7(), agencyId: ctx.agencyId, productId: r.productId!, kind, depotDelta: sign * d.depot, driverDelta: sign * d.driver, orderId: r.orderId, driverId, createdBy: ctx.userId };
    }),
  );
}

/**
 * Mouvements de stock déclenchés par un changement de statut (CDC § 8.8.3) :
 * lancement → sortie ; livrée → livraison (retour client : entrée au dépôt) ; échec/annulation → rien tant que le colis n'est pas rendu.
 * Une correction de statut écrit le mouvement inverse : rien n'est jamais modifié.
 */
export async function stockOnTransition(ctx: Ctx, order: { id: string; type: string; driverId: string | null }, from: string, to: string) {
  const items = await stockItems(ctx.tx, [order.id]);
  if (!items.length) return;
  const isReturn = order.type === 'return';
  if (from === 'pending' && to === 'in_progress' && !isReturn) return write(ctx, 'out', items, order.driverId);
  if (to === 'delivered' && from === 'in_progress') return write(ctx, isReturn ? 'customer_return' : 'delivered', items, order.driverId);
  if (from !== 'pending' && from !== 'in_progress') {
    // Correction entre statuts terminés.
    if (from === 'delivered' && !isReturn) return write(ctx, 'delivered', items, order.driverId, -1); // l'article redevient « chez le livreur »
    if (from === 'delivered' && isReturn) return write(ctx, 'customer_return', items, order.driverId, -1);
    if (to === 'delivered' && !isReturn) {
      const [back] = await ctx.tx.select({ id: schema.parcelReturns.id }).from(schema.parcelReturns).where(eq(schema.parcelReturns.orderId, order.id));
      if (back) await write(ctx, 'returned', items, order.driverId, -1); // déjà rapporté au dépôt : il ressort
      return write(ctx, 'delivered', items, order.driverId);
    }
    if (to === 'delivered' && isReturn) return write(ctx, 'customer_return', items, order.driverId);
  }
}

/** Colis rapportés au dépôt (fiche de caisse) : chez le livreur −, en dépôt +. */
export async function stockOnReturned(ctx: Ctx, orders: { id: string; driverId: string | null; type: string }[]) {
  const forward = orders.filter((o) => o.type !== 'return');
  const items = await stockItems(ctx.tx, forward.map((o) => o.id));
  for (const o of forward) await write(ctx, 'returned', items.filter((i) => i.orderId === o.id), o.driverId);
}

/** Quantités disponibles (dépôt − commandes en attente), verrouillées pour la transaction en cours. */
export async function availability(tx: Tx, agencyId: string, productIds: string[], excludeOrderId?: string) {
  if (!productIds.length) return new Map<string, number>();
  const { products: p, stockMovements: m, orderItems: oi, orders: o } = schema;
  await tx.select({ id: p.id }).from(p).where(and(eq(p.agencyId, agencyId), inArray(p.id, productIds))).for('update');
  const depot = await tx
    .select({ productId: m.productId, n: sql<number>`coalesce(sum(${m.depotDelta}), 0)::int` })
    .from(m)
    .where(and(eq(m.agencyId, agencyId), inArray(m.productId, productIds)))
    .groupBy(m.productId);
  const pending = await tx
    .select({ productId: oi.productId, n: sql<number>`coalesce(sum(${oi.quantity}), 0)::int` })
    .from(oi)
    .innerJoin(o, eq(o.id, oi.orderId))
    .where(and(eq(o.agencyId, agencyId), eq(o.status, 'pending'), sql`${o.type} <> 'return'`, inArray(oi.productId, productIds), excludeOrderId ? sql`${o.id} <> ${excludeOrderId}` : undefined))
    .groupBy(oi.productId);
  return new Map(productIds.map((id) => [id, (depot.find((d) => d.productId === id)?.n ?? 0) - (pending.find((x) => x.productId === id)?.n ?? 0)]));
}

type ItemIn = { label: string; quantity: number; productId?: string | null };
export type StockCheck =
  | { ok: true; items: { label: string; quantity: number; productId: string | null }[] }
  | { ok: false; code: 'stock_product' | 'stock'; index: number; available?: number };

/**
 * Partenaire avec stock (CDC § 8.3.1, § 8.8) : chaque ligne vient du catalogue, et une commande est bloquée si le stock
 * disponible manque (sauf un retour, qui rapporte au dépôt). Les lignes des autres partenaires restent en texte libre.
 */
export async function checkStockItems(tx: Tx, agencyId: string, partnerId: string, type: string, items: ItemIn[], excludeOrderId?: string): Promise<StockCheck> {
  const [partner] = await tx.select({ stock: schema.partners.stockEnabled }).from(schema.partners).where(eq(schema.partners.id, partnerId));
  if (!partner?.stock) return { ok: true, items: items.map((i) => ({ label: i.label, quantity: i.quantity, productId: null })) };
  const p = schema.products;
  const ids = [...new Set(items.map((i) => i.productId).filter((x): x is string => !!x))];
  const products = ids.length
    ? await tx.select({ id: p.id, name: p.name, variant: p.variant }).from(p).where(and(eq(p.agencyId, agencyId), eq(p.partnerId, partnerId), eq(p.archived, false), inArray(p.id, ids)))
    : [];
  const missing = items.findIndex((i) => !i.productId || !products.some((x) => x.id === i.productId));
  if (missing >= 0) return { ok: false, code: 'stock_product', index: missing };
  if (type !== 'return') {
    const available = await availability(tx, agencyId, ids, excludeOrderId);
    const wanted = new Map<string, number>();
    for (const i of items) wanted.set(i.productId!, (wanted.get(i.productId!) ?? 0) + i.quantity);
    const short = items.findIndex((i) => wanted.get(i.productId!)! > (available.get(i.productId!) ?? 0));
    if (short >= 0) return { ok: false, code: 'stock', index: short, available: Math.max(0, available.get(items[short]!.productId!) ?? 0) };
  }
  return {
    ok: true,
    items: items.map((i) => {
      const prod = products.find((x) => x.id === i.productId)!;
      return { label: prod.variant ? `${prod.name} ${prod.variant}` : prod.name, quantity: i.quantity, productId: prod.id };
    }),
  };
}
