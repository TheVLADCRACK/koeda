import { isUrgent, localMinutes, storageCharges } from '@koeda/core';
import { schema } from '@koeda/db';
import { and, eq, gte, inArray, lt, sql } from 'drizzle-orm';
import { partnerBalances, storageFeesOf } from './balances';
import { loadCashDay } from './cash-data';
import { inAgency, type Membership } from './membership';
import { businessDay } from './money-day';
import { productLevels } from './stock-data';

type Window = { start: Date; end: Date };

/** Chiffres d'une journée : commandes terminées et argent (frais, frais d'expédition, pertes). */
async function dayFigures(tx: Parameters<Parameters<typeof inAgency>[2]>[0], agencyId: string, w: Window) {
  const { orders: o, cashDiscrepancies: x } = schema;
  const [r] = await tx
    .select({
      delivered: sql<number>`count(*) filter (where ${o.status} = 'delivered')::int`,
      failed: sql<number>`count(*) filter (where ${o.status} = 'failed')::int`,
      cancelled: sql<number>`count(*) filter (where ${o.status} = 'cancelled')::int`,
      collected: sql<number>`coalesce(sum(${o.amountToCollect}) filter (where ${o.status} = 'delivered'), 0)::bigint`,
      fees: sql<number>`coalesce(sum(${o.fee}) filter (where ${o.status} in ('delivered', 'failed')), 0)::bigint`,
      shipment: sql<number>`coalesce(sum(${o.shipmentCost}) filter (where ${o.status} = 'delivered'), 0)::bigint`,
    })
    .from(o)
    .where(and(eq(o.agencyId, agencyId), inArray(o.status, ['delivered', 'failed', 'cancelled']), gte(o.closedAt, w.start), lt(o.closedAt, w.end)));
  const [l] = await tx
    .select({ n: sql<number>`coalesce(sum(${x.amount}), 0)::bigint` })
    .from(x)
    .where(and(eq(x.agencyId, agencyId), eq(x.decision, 'loss'), gte(x.decidedAt, w.start), lt(x.decidedAt, w.end)));
  return { delivered: r!.delivered, failed: r!.failed, cancelled: r!.cancelled, collected: Number(r!.collected), fees: Number(r!.fees), shipment: Number(r!.shipment), losses: Number(l!.n) };
}

/**
 * Tableau de bord du jour (A-12, CDC § 8.10.1) : chaque chiffre comparé au même jour de la semaine précédente.
 * L'argent n'est lu qu'avec le droit « Chiffres financiers ».
 */
export async function loadDashboard(m: Membership, userId: string, opts: { finance: boolean; cash: boolean }) {
  const agencyId = m.agency.id;
  const now = new Date();
  const today = businessDay(m.agency.timezone);
  const week = 7 * 86_400_000;
  const lastWeek = { start: new Date(today.start.getTime() - week), end: new Date(today.end.getTime() - week) };
  const lastWeekDay = businessDay(m.agency.timezone, undefined, new Date(now.getTime() - week)).day;
  const { orders: o, partners: p, drivers: d } = schema;
  const data = await inAgency(agencyId, userId, async (tx) => {
    const open = await tx
      .select({ status: o.status, driverId: o.driverId, deliveryHour: o.deliveryHour, createdAt: o.createdAt })
      .from(o)
      .where(and(eq(o.agencyId, agencyId), inArray(o.status, ['pending', 'in_progress'])));
    const todayFig = await dayFigures(tx, agencyId, today);
    const weekFig = await dayFigures(tx, agencyId, lastWeek);
    const [counts] = await tx
      .select({
        partners: sql<number>`(select count(*) from ${p} where ${p.agencyId} = ${agencyId})::int`,
        drivers: sql<number>`(select count(*) from ${d} where ${d.agencyId} = ${agencyId} and ${d.status} <> 'deleted')::int`,
      })
      .from(sql`(select 1) as one`);
    const levels = await productLevels(tx, agencyId);
    const partners = levels.length ? await tx.select({ id: p.id, name: p.displayName }).from(p).where(eq(p.agencyId, agencyId)) : [];
    const balances = opts.finance ? await partnerBalances(tx, agencyId, undefined, undefined, m.agency.timezone) : new Map<string, number>();
    const fees = opts.finance ? await storageFeesOf(tx, agencyId) : new Map();
    return { open, todayFig, weekFig, counts: counts!, levels, partners, balances, fees };
  });

  const minutes = localMinutes(now, m.agency.timezone);
  const pending = data.open.filter((x) => x.status === 'pending');
  const running = data.open.filter((x) => x.status === 'in_progress');
  const storageOn = (day: string) =>
    [...data.fees.values()].reduce((a, rows) => a + storageCharges(rows, day).filter((ch) => ch.on === day).reduce((s, ch) => s + ch.fee, 0), 0);
  const revenue = (f: typeof data.todayFig, day: string) => f.fees + storageOn(day);
  const cash = opts.cash ? await loadCashDay(m, userId) : null;
  const partnerName = new Map(data.partners.map((x) => [x.id, x.name]));
  return {
    currency: m.agency.currencyCode,
    timezone: m.agency.timezone,
    day: today.day,
    tasks: { partners: data.counts.partners === 0, drivers: data.counts.drivers === 0 },
    pipeline: {
      pending: pending.length,
      late: pending.filter((x) => isUrgent({ deliveryHour: x.deliveryHour, waitedMs: now.getTime() - x.createdAt.getTime() }, minutes)).length,
      running: running.length,
      onRoad: new Set(running.map((x) => x.driverId).filter(Boolean)).size,
      delivered: data.todayFig.delivered,
      deliveredBefore: data.weekFig.delivered,
      failed: data.todayFig.failed,
      failedBefore: data.weekFig.failed,
      cancelled: data.todayFig.cancelled,
    },
    money: opts.finance
      ? {
          collected: data.todayFig.collected,
          handed: cash ? cash.rows.reduce((a, r) => a + r.handedDay, 0) : null,
          remaining: cash ? cash.rows.reduce((a, r) => a + Math.max(0, r.remaining), 0) : null,
          toPartners: [...data.balances.values()].filter((b) => b > 0).reduce((a, b) => a + b, 0),
          fees: revenue(data.todayFig, today.day),
          shipment: data.todayFig.shipment,
          margin: revenue(data.todayFig, today.day) - data.todayFig.shipment - data.todayFig.losses,
          marginBefore: revenue(data.weekFig, lastWeekDay) - data.weekFig.shipment - data.weekFig.losses,
        }
      : null,
    drivers: cash
      ? cash.rows.map((r) => ({ id: r.driverId, name: r.name, running: running.filter((x) => x.driverId === r.driverId).length, delivered: r.delivered, failed: r.failed, remaining: r.remaining }))
      : null,
    stock: {
      below: data.levels.filter((x) => !x.archived && x.state === 'below').map((x) => `${x.variant ? `${x.name} ${x.variant}` : x.name} · ${partnerName.get(x.partnerId) ?? ''}`),
      oldParcels: cash ? cash.rows.reduce((a, r) => a + r.parcelsOld, 0) : 0,
    },
  };
}

export type DashboardData = Awaited<ReturnType<typeof loadDashboard>>;
