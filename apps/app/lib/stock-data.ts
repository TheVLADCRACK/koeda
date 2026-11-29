import { formatOrderNumber, stockState } from '@koeda/core';
import { schema, type Tx } from '@koeda/db';
import { and, asc, desc, eq, gte, inArray, ne, sql } from 'drizzle-orm';
import { env } from './env';
import { inAgency, type Membership } from './membership';
import { businessDay } from './money-day';
import { currencyDecimals } from './network-data';

export type StockProduct = {
  id: string;
  partnerId: string;
  name: string;
  variant: string | null;
  defaultPrice: number | null;
  alertThreshold: number;
  archived: boolean;
  depot: number;
  withDrivers: number;
  pending: number;
  available: number;
  state: 'below' | 'at' | 'ok';
};

/** Niveaux de stock des produits (somme des mouvements ; disponible = dépôt − commandes en attente). */
export async function productLevels(tx: Tx, agencyId: string, partnerIds?: string[]): Promise<StockProduct[]> {
  const { products: p, stockMovements: m, orderItems: oi, orders: o } = schema;
  const products = await tx
    .select({ id: p.id, partnerId: p.partnerId, name: p.name, variant: p.variant, defaultPrice: p.defaultPrice, alertThreshold: p.alertThreshold, archived: p.archived })
    .from(p)
    .where(and(eq(p.agencyId, agencyId), partnerIds ? inArray(p.partnerId, partnerIds) : undefined))
    .orderBy(asc(p.name), asc(p.variant));
  if (!products.length) return [];
  const ids = products.map((x) => x.id);
  const sums = await tx
    .select({ productId: m.productId, depot: sql<number>`coalesce(sum(${m.depotDelta}), 0)::int`, driver: sql<number>`coalesce(sum(${m.driverDelta}), 0)::int` })
    .from(m)
    .where(and(eq(m.agencyId, agencyId), inArray(m.productId, ids)))
    .groupBy(m.productId);
  const pending = await tx
    .select({ productId: oi.productId, n: sql<number>`coalesce(sum(${oi.quantity}), 0)::int` })
    .from(oi)
    .innerJoin(o, eq(o.id, oi.orderId))
    .where(and(eq(o.agencyId, agencyId), eq(o.status, 'pending'), ne(o.type, 'return'), inArray(oi.productId, ids)))
    .groupBy(oi.productId);
  return products.map((x) => {
    const s = sums.find((r) => r.productId === x.id);
    const depot = s?.depot ?? 0;
    const pend = pending.find((r) => r.productId === x.id)?.n ?? 0;
    const available = depot - pend;
    return { ...x, depot, withDrivers: s?.driver ?? 0, pending: pend, available, state: stockState(available, x.alertThreshold) };
  });
}

/** Stock d'un partenaire (A-27) : produits, niveaux et derniers mouvements. */
export async function loadStock(m: Membership, userId: string, partnerParam?: string) {
  const { partners: pt, stockMovements: mv, products: p, orders: o, drivers: d, goodsReceipts: gr } = schema;
  const agencyId = m.agency.id;
  return inAgency(agencyId, userId, async (tx) => {
    const partners = await tx.select({ id: pt.id, name: pt.displayName }).from(pt).where(and(eq(pt.agencyId, agencyId), eq(pt.stockEnabled, true), ne(pt.status, 'archived'))).orderBy(asc(pt.displayName));
    const partner = partners.find((x) => x.id === partnerParam) ?? partners[0] ?? null;
    if (!partner) return { partners, partner: null, products: [] as StockProduct[], movements: [], timezone: m.agency.timezone, currency: m.agency.currencyCode, decimals: await currencyDecimals(m.agency.currencyCode) };
    const products = await productLevels(tx, agencyId, [partner.id]);
    const movements = await tx
      .select({ id: mv.id, kind: mv.kind, depot: mv.depotDelta, driver: mv.driverDelta, product: p.name, variant: p.variant, orderNumber: o.number, orderStatus: o.status, driver_: d.name, receipt: gr.number, reason: mv.reason, at: mv.createdAt })
      .from(mv)
      .innerJoin(p, eq(p.id, mv.productId))
      .leftJoin(o, eq(o.id, mv.orderId))
      .leftJoin(d, eq(d.id, mv.driverId))
      .leftJoin(gr, eq(gr.id, mv.receiptId))
      .where(and(eq(mv.agencyId, agencyId), eq(p.partnerId, partner.id)))
      .orderBy(desc(mv.createdAt))
      .limit(30);
    return {
      partners,
      partner,
      products,
      movements: movements.map(({ driver_, ...x }) => ({ ...x, driverName: driver_, orderNumber: x.orderNumber ? formatOrderNumber(m.agency.orderPrefix, x.orderNumber) : null, at: x.at.toISOString() })),
      timezone: m.agency.timezone,
      currency: m.agency.currencyCode,
      decimals: await currencyDecimals(m.agency.currencyCode),
    };
  });
}

/** Bon de réception, régénéré à l'identique depuis les données (A-28) ; jamais stocké. */
export async function loadReceipt(m: Membership, userId: string, id: string) {
  const { goodsReceipts: gr, stockMovements: mv, products: p, partners: pt, user } = schema;
  return inAgency(m.agency.id, userId, async (tx) => {
    const [r] = await tx
      .select({ id: gr.id, number: gr.number, note: gr.note, at: gr.createdAt, partner: pt.displayName, whatsapp: pt.whatsapp, by: user.name })
      .from(gr)
      .innerJoin(pt, eq(pt.id, gr.partnerId))
      .leftJoin(user, eq(user.id, gr.createdBy))
      .where(and(eq(gr.id, id), eq(gr.agencyId, m.agency.id)));
    if (!r) return null;
    const lines = await tx
      .select({ product: p.name, variant: p.variant, quantity: mv.depotDelta })
      .from(mv)
      .innerJoin(p, eq(p.id, mv.productId))
      .where(eq(mv.receiptId, id))
      .orderBy(asc(p.name));
    return { ...r, at: r.at.toISOString(), lines, agency: m.agency.name, prefix: m.agency.orderPrefix, timezone: m.agency.timezone, siteUrl: env().PUBLIC_SITE_URL ?? null };
  });
}

/**
 * Inventaire du jour (A-29) : une liste courte, proposée automatiquement — produits qui ont bougé aujourd'hui
 * ou ont eu un écart ces 7 derniers jours, sauf ceux déjà recomptés aujourd'hui.
 */
export async function loadInventory(m: Membership, userId: string, partnerId?: string) {
  const { stockMovements: mv, products: p, partners: pt } = schema;
  const agencyId = m.agency.id;
  const day = businessDay(m.agency.timezone);
  return inAgency(agencyId, userId, async (tx) => {
    let ids: string[];
    if (partnerId) {
      ids = (await tx.select({ id: p.id }).from(p).where(and(eq(p.agencyId, agencyId), eq(p.partnerId, partnerId), eq(p.archived, false)))).map((x) => x.id);
    } else {
      const moved = await tx
        .selectDistinct({ id: mv.productId })
        .from(mv)
        .where(and(eq(mv.agencyId, agencyId), sql`(${mv.kind} not in ('count', 'adjustment') and ${mv.createdAt} >= ${day.start}) or (${mv.kind} = 'adjustment' and ${mv.createdAt} > now() - interval '7 days')`));
      const counted = await tx
        .selectDistinct({ id: mv.productId })
        .from(mv)
        .where(and(eq(mv.agencyId, agencyId), inArray(mv.kind, ['count', 'adjustment']), gte(mv.createdAt, day.start)));
      ids = moved.map((x) => x.id).filter((id) => !counted.some((c) => c.id === id));
    }
    const levels = ids.length ? (await productLevels(tx, agencyId)).filter((x) => ids.includes(x.id) && !x.archived) : [];
    const names = ids.length ? await tx.select({ id: p.id, partner: pt.displayName }).from(p).innerJoin(pt, eq(pt.id, p.partnerId)).where(inArray(p.id, ids)) : [];
    return levels.map((x) => ({ id: x.id, name: x.name, variant: x.variant, partner: names.find((n) => n.id === x.id)?.partner ?? '', expected: x.depot }));
  });
}

/** Arrivée sur Stock : les partenaires avec gestion du stock, résumé par partenaire (produits, sous le seuil, dernière réception). */
export async function loadStockPartners(m: Membership, userId: string) {
  const { partners: pt, goodsReceipts: gr } = schema;
  const agencyId = m.agency.id;
  return inAgency(agencyId, userId, async (tx) => {
    const partners = await tx.select({ id: pt.id, name: pt.displayName, type: pt.type }).from(pt).where(and(eq(pt.agencyId, agencyId), eq(pt.stockEnabled, true), ne(pt.status, 'archived'))).orderBy(asc(pt.displayName));
    const levels = partners.length ? await productLevels(tx, agencyId, partners.map((p) => p.id)) : [];
    const receipts = await tx.select({ partnerId: gr.partnerId, at: sql<string>`max(${gr.createdAt})` }).from(gr).where(eq(gr.agencyId, agencyId)).groupBy(gr.partnerId);
    return partners.map((p) => {
      const mine = levels.filter((x) => x.partnerId === p.id && !x.archived);
      const last = receipts.find((r) => r.partnerId === p.id)?.at;
      return {
        ...p,
        products: mine.length,
        below: mine.filter((x) => x.state !== 'ok').length,
        depot: mine.reduce((a, x) => a + x.depot, 0),
        withDrivers: mine.reduce((a, x) => a + x.withDrivers, 0),
        lastReceipt: last ? new Date(last).toISOString() : null,
      };
    });
  });
}
export type StockPartner = Awaited<ReturnType<typeof loadStockPartners>>[number];
