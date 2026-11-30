import { formatOrderNumber, orderNet, periodRange } from '@koeda/core';
import { NO_AGENCY, schema, withRls, type Tx } from '@koeda/db';
import { and, asc, desc, eq, gte, inArray, lt, sql } from 'drizzle-orm';
import { getDb } from './db';
import { businessDay } from './money-day';
import { currencyDecimals } from './network-data';
import { loadStatements } from './statements-data';
import { productLevels } from './stock-data';

// Espace partenaire (CDC § 8.9) : chaque lecture passe par `inPartner`, qui fixe app.partner_id ;
// la RLS (manual/80_partner.sql) limite alors toutes les tables aux lignes de CE partenaire dans CETTE agence.

export type PartnerLink = { agencyId: string; partnerId: string };
export const AGENCY_COOKIE = 'koeda_pa';
const OPEN = ['pending', 'in_progress'];

export function inPartner<T>(l: PartnerLink, userId: string, fn: (tx: Tx) => Promise<T>) {
  return getDb().db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.agency_id', ${l.agencyId}, true), set_config('app.actor_id', ${userId}, true), set_config('app.partner_id', ${l.partnerId}, true)`);
    return fn(tx);
  });
}

export async function partnerLinksOf(userId: string): Promise<PartnerLink[]> {
  const l = schema.partnerLinks;
  return withRls(getDb().db, { agencyId: NO_AGENCY, actorId: userId }, (tx) =>
    tx.select({ agencyId: l.agencyId, partnerId: l.partnerId }).from(l).where(eq(l.userId, userId)).orderBy(asc(l.createdAt)),
  );
}

/** Agences du partenaire (sélecteur en haut de l'écran) et agence courante. */
export async function partnerSpace(userId: string, wanted?: string) {
  const links = await partnerLinksOf(userId);
  if (!links.length) return null;
  const all = await Promise.all(
    links.map((l) =>
      inPartner(l, userId, async (tx) => {
        const [agency] = await tx.select().from(schema.agencies).where(eq(schema.agencies.id, l.agencyId));
        const [partner] = await tx.select({ id: schema.partners.id, name: schema.partners.displayName, stock: schema.partners.stockEnabled }).from(schema.partners);
        const [open] = await tx.select({ n: sql<number>`count(*)::int` }).from(schema.orders).where(inArray(schema.orders.status, OPEN));
        return { ...l, agency: agency!, partner: partner!, open: open?.n ?? 0 };
      }),
    ),
  );
  return { all, current: all.find((x) => x.agencyId === wanted) ?? all[0]! };
}
export type PartnerCtx = NonNullable<Awaited<ReturnType<typeof partnerSpace>>>['current'];

const money = async (ctx: PartnerCtx) => ({ currency: ctx.agency.currencyCode, decimals: await currencyDecimals(ctx.agency.currencyCode), timezone: ctx.agency.timezone });

export type PartnerOrder = { id: string; number: string; items: string; place: string; customer: string; amount: number; fee: number | null; net: number | null; status: string; type: string; driver: string | null; reason: string | null; at: string; closedAt: string | null; fromPartner: boolean };

/** Lignes d'affichage : frais visibles seulement une fois la commande terminée (décision du 20/11). */
async function describe(tx: Tx, ctx: PartnerCtx, rows: (typeof schema.orders.$inferSelect)[]): Promise<PartnerOrder[]> {
  if (!rows.length) return [];
  const ids = rows.map((r) => r.id);
  const items = await tx.select({ orderId: schema.orderItems.orderId, label: schema.orderItems.label, quantity: schema.orderItems.quantity }).from(schema.orderItems).where(inArray(schema.orderItems.orderId, ids)).orderBy(asc(schema.orderItems.position));
  const driverIds = [...new Set(rows.map((r) => r.driverId).filter((x): x is string => !!x))];
  const drivers = driverIds.length ? await tx.select({ id: schema.drivers.id, name: schema.drivers.name }).from(schema.drivers).where(inArray(schema.drivers.id, driverIds)) : [];
  const ev = schema.orderEvents;
  const reasons = await tx
    .select({ orderId: ev.orderId, text: ev.text, key: schema.reasons.defaultKey, label: schema.reasons.label })
    .from(ev)
    .leftJoin(schema.reasons, eq(schema.reasons.id, ev.reasonId))
    .where(and(inArray(ev.orderId, ids), inArray(ev.kind, ['failed', 'cancelled'])))
    .orderBy(desc(ev.occurredAt));
  return rows.map((r) => {
    const done = r.status === 'delivered' || r.status === 'failed';
    const why = reasons.find((x) => x.orderId === r.id);
    return {
      id: r.id,
      customer: r.customerPhone,
      number: formatOrderNumber(ctx.agency.orderPrefix, r.number),
      items: items.filter((i) => i.orderId === r.id).map((i) => `${i.label} × ${i.quantity}`).join(', '),
      place: r.place,
      amount: r.amountToCollect,
      fee: done ? r.fee : null,
      net: done ? orderNet({ status: r.status, amount: r.amountToCollect, fee: r.fee }) : null,
      status: r.status,
      type: r.type,
      driver: drivers.find((d) => d.id === r.driverId)?.name.split(' ')[0] ?? null, // prénom seulement, jamais le numéro
      reason: why ? (why.text ?? why.label ?? (why.key ? `key:${why.key}` : null)) : null,
      at: r.createdAt.toISOString(),
      closedAt: r.closedAt?.toISOString() ?? null,
      fromPartner: r.origin === 'partner',
    };
  });
}

/** P-03 : en cours, terminées aujourd'hui, indicateurs du jour comparés au même jour la semaine dernière. */
export async function loadPartnerOrders(ctx: PartnerCtx, userId: string) {
  const day = businessDay(ctx.agency.timezone);
  const week = 7 * 86_400_000;
  const o = schema.orders;
  const data = await inPartner(ctx, userId, async (tx) => {
    const open = await tx.select().from(o).where(inArray(o.status, OPEN)).orderBy(asc(o.createdAt));
    const done = await tx.select().from(o).where(and(gte(o.closedAt, day.start), lt(o.closedAt, day.end))).orderBy(desc(o.closedAt));
    const [last] = await tx
      .select({ n: sql<number>`count(*)::int` })
      .from(o)
      .where(and(eq(o.status, 'delivered'), gte(o.closedAt, new Date(+day.start - week)), lt(o.closedAt, new Date(+day.end - week))));
    return { open: await describe(tx, ctx, open), done: await describe(tx, ctx, done), lastWeek: last?.n ?? 0 };
  });
  const st = await loadStatements(ctx, userId, undefined, ctx.partnerId, (fn) => inPartner(ctx, userId, fn));
  return { ...data, ...(await money(ctx)), balance: st.summaries[0]?.balance ?? 0, waiting: data.open.filter((x) => x.status === 'pending').length };
}

/** P-05 : détail et historique des statuts. */
export async function loadPartnerOrder(ctx: PartnerCtx, userId: string, id: string) {
  const o = schema.orders;
  const ev = schema.orderEvents;
  return inPartner(ctx, userId, async (tx) => {
    const rows = await tx.select().from(o).where(eq(o.id, id));
    if (!rows.length) return null;
    const [order] = await describe(tx, ctx, rows);
    const events = await tx.select({ kind: ev.kind, to: ev.toStatus, actor: ev.actorType, at: ev.occurredAt }).from(ev).where(and(eq(ev.orderId, id), sql`${ev.kind} <> 'edited'`)).orderBy(asc(ev.occurredAt));
    const [dispute] = await tx.select({ claim: schema.disputes.claim, response: schema.disputes.response, closedAt: schema.disputes.closedAt }).from(schema.disputes).where(eq(schema.disputes.orderId, id)).orderBy(desc(schema.disputes.createdAt)).limit(1);
    return { order: order!, events: events.map((e) => ({ ...e, at: e.at.toISOString() })), dispute: dispute ?? null, ...(await money(ctx)) };
  });
}

/** P-06 / P-07 : relevé du jour (ou d'un jour passé), relevés envoyés, reversements reçus, numéro de reversement. */
export async function loadPartnerMoney(ctx: PartnerCtx, userId: string, dayParam?: string) {
  const run = <T,>(fn: (tx: Tx) => Promise<T>) => inPartner(ctx, userId, fn);
  const st = await loadStatements(ctx, userId, dayParam, ctx.partnerId, run);
  const rest = await run(async (tx) => {
    const s = schema.statements;
    const t = schema.partnerTransfers;
    const pn = schema.partnerPayoutNumbers;
    const past = await tx.select({ day: s.day, number: s.number, net: s.net }).from(s).orderBy(desc(s.day)).limit(30);
    const transfers = await tx.select({ id: t.id, kind: t.kind, amount: t.amount, method: t.method, receipt: t.receiptNumber, at: t.createdAt }).from(t).orderBy(desc(t.createdAt)).limit(20);
    const payout = await tx
      .select({ operator: schema.mobileMoneyOperators.name, code: pn.operatorCode, other: pn.operatorOther, number: pn.number, holder: pn.holderName })
      .from(pn)
      .leftJoin(schema.mobileMoneyOperators, eq(schema.mobileMoneyOperators.code, pn.operatorCode))
      .orderBy(asc(pn.position))
      .limit(1);
    return { past, transfers: transfers.map((x) => ({ ...x, at: x.at.toISOString() })), payout: payout[0] ?? null };
  });
  return { ...st, ...rest };
}

/** P-08 : stock (lecture seule), bons de réception, chiffres de la période comparés à la précédente. */
export async function loadPartnerStock(ctx: PartnerCtx, userId: string, period: 'week' | 'month' | 'year', anchor: string) {
  const r = periodRange(period, anchor);
  const o = schema.orders;
  const at = (d: string) => sql`(${d}::date)::timestamp at time zone ${ctx.agency.timezone}`;
  const count = (from: string, to: string) => ({
    sent: sql<number>`count(*) filter (where ${o.createdAt} >= ${at(from)} and ${o.createdAt} < ${at(to)})::int`,
    delivered: sql<number>`count(*) filter (where ${o.status} = 'delivered' and ${o.closedAt} >= ${at(from)} and ${o.closedAt} < ${at(to)})::int`,
    failed: sql<number>`count(*) filter (where ${o.status} = 'failed' and ${o.closedAt} >= ${at(from)} and ${o.closedAt} < ${at(to)})::int`,
    cancelled: sql<number>`count(*) filter (where ${o.status} = 'cancelled' and ${o.closedAt} >= ${at(from)} and ${o.closedAt} < ${at(to)})::int`,
  });
  return inPartner(ctx, userId, async (tx) => {
    const [cur] = await tx.select(count(r.from, r.to)).from(o);
    const [prev] = await tx.select(count(r.prevFrom, r.from)).from(o);
    const products = ctx.partner.stock ? (await productLevels(tx, ctx.agencyId, [ctx.partnerId])).filter((p) => !p.archived) : [];
    const g = schema.goodsReceipts;
    const receipts = ctx.partner.stock
      ? await tx
          .select({ id: g.id, number: g.number, at: g.createdAt, items: sql<number>`(select coalesce(sum(${schema.stockMovements.depotDelta}), 0)::int from ${schema.stockMovements} where ${schema.stockMovements.receiptId} = ${g.id})`, by: schema.user.name })
          .from(g)
          .leftJoin(schema.user, eq(schema.user.id, g.createdBy))
          .orderBy(desc(g.createdAt))
          .limit(10)
      : [];
    // Lignes des bons (PDF produit dans le navigateur) : produit et quantité reçue au dépôt.
    const sm = schema.stockMovements;
    const lines = receipts.length
      ? await tx
          .select({ receiptId: sm.receiptId, name: schema.products.name, variant: schema.products.variant, qty: sql<number>`sum(${sm.depotDelta})::int` })
          .from(sm)
          .innerJoin(schema.products, eq(schema.products.id, sm.productId))
          .where(inArray(sm.receiptId, receipts.map((x) => x.id)))
          .groupBy(sm.receiptId, schema.products.name, schema.products.variant)
      : [];
    return {
      period,
      anchor,
      range: r,
      cur: cur!,
      prev: prev!,
      products,
      receipts: receipts.map((x) => ({ ...x, at: x.at.toISOString(), lines: lines.filter((l) => l.receiptId === x.id).map((l) => ({ name: [l.name, l.variant].filter(Boolean).join(' · '), qty: l.qty })) })),
    };
  });
}
