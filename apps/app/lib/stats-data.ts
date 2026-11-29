import { archiveCutoff, partnerRates, periodRange, storageCharges, type Period } from '@koeda/core';
import { schema, type Tx } from '@koeda/db';
import { and, desc, eq, gte, inArray, isNotNull, lt, sql } from 'drizzle-orm';
import { localDate, storageFeesOf } from './balances';
import { inAgency, type Membership } from './membership';
import { currencyDecimals } from './network-data';

/** Début de la journée de travail (5 h, heure de l'agence) d'une date AAAA-MM-JJ. */
const dayStart = (day: string, tz: string) => archiveCutoff(new Date(`${day}T12:00:00Z`), tz);
const shift = (day: string, days: number) => new Date(Date.parse(`${day}T12:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

async function figures(tx: Tx, agencyId: string, start: Date, end: Date, fees: Map<string, { monthlyFee: number; startsOn: string }[]>, fromDay: string, toDay: string) {
  const { orders: o, cashDiscrepancies: x, partnerTransfers: t } = schema;
  const [r] = await tx
    .select({
      received: sql<number>`count(*) filter (where ${o.createdAt} >= ${start} and ${o.createdAt} < ${end})::int`,
      delivered: sql<number>`count(*) filter (where ${o.status} = 'delivered' and ${o.closedAt} >= ${start} and ${o.closedAt} < ${end})::int`,
      failed: sql<number>`count(*) filter (where ${o.status} = 'failed' and ${o.closedAt} >= ${start} and ${o.closedAt} < ${end})::int`,
      cancelled: sql<number>`count(*) filter (where ${o.status} = 'cancelled' and ${o.closedAt} >= ${start} and ${o.closedAt} < ${end})::int`,
      cancelledAfterLaunch: sql<number>`count(*) filter (where ${o.status} = 'cancelled' and ${o.launchedAt} is not null and ${o.closedAt} >= ${start} and ${o.closedAt} < ${end})::int`,
      launched: sql<number>`count(*) filter (where ${o.launchedAt} >= ${start} and ${o.launchedAt} < ${end})::int`,
      collected: sql<number>`coalesce(sum(${o.amountToCollect}) filter (where ${o.status} = 'delivered' and ${o.closedAt} >= ${start} and ${o.closedAt} < ${end}), 0)::bigint`,
      fees: sql<number>`coalesce(sum(${o.fee}) filter (where ${o.status} in ('delivered', 'failed') and ${o.closedAt} >= ${start} and ${o.closedAt} < ${end}), 0)::bigint`,
      shipment: sql<number>`coalesce(sum(${o.shipmentCost}) filter (where ${o.status} = 'delivered' and ${o.closedAt} >= ${start} and ${o.closedAt} < ${end}), 0)::bigint`,
    })
    .from(o)
    .where(eq(o.agencyId, agencyId));
  const [l] = await tx.select({ n: sql<number>`coalesce(sum(${x.amount}), 0)::bigint` }).from(x).where(and(eq(x.agencyId, agencyId), eq(x.decision, 'loss'), gte(x.decidedAt, start), lt(x.decidedAt, end)));
  const [g] = await tx.select({ n: sql<number>`coalesce(sum(${x.amount}), 0)::bigint` }).from(x).where(and(eq(x.agencyId, agencyId), gte(x.createdAt, start), lt(x.createdAt, end)));
  const [p] = await tx
    .select({ n: sql<number>`coalesce(sum(${t.amount}), 0)::bigint` })
    .from(t)
    .where(and(eq(t.agencyId, agencyId), eq(t.kind, 'payout'), gte(t.createdAt, start), lt(t.createdAt, end)));
  const storage = [...fees.values()].reduce((a, rows) => a + storageCharges(rows, shift(toDay, -1)).filter((ch) => ch.on >= fromDay && ch.on < toDay).reduce((s, ch) => s + ch.fee, 0), 0);
  const rates = partnerRates(r!);
  const revenue = Number(r!.fees) + storage;
  return {
    received: r!.received,
    delivered: r!.delivered,
    failed: r!.failed,
    cancelled: r!.cancelled,
    ...rates,
    collected: Number(r!.collected),
    revenue,
    shipment: Number(r!.shipment),
    paidOut: Number(p!.n),
    gaps: Number(g!.n),
    margin: revenue - Number(r!.shipment) - Number(l!.n),
  };
}

/**
 * Statistiques (A-44, CDC § 8.10.2) calculées à la demande sur les commandes (décision du 21/11) : leurs lignes d'argent
 * sont gardées pour toujours. Seuls les lieux, effacés à 90 jours, se limitent aux 90 derniers jours.
 */
export async function loadStats(m: Membership, userId: string, period: Period, anchorParam?: string) {
  const tz = m.agency.timezone;
  const today = localDate(new Date(Date.now() - 5 * 3_600_000), tz);
  const anchor = anchorParam && /^\d{4}-\d{2}-\d{2}$/.test(anchorParam) && anchorParam <= today ? anchorParam : today;
  const range = periodRange(period, anchor);
  const start = dayStart(range.from, tz);
  const end = dayStart(range.to, tz);
  const prevStart = dayStart(range.prevFrom, tz);
  const year = anchor.slice(0, 4);
  const agencyId = m.agency.id;
  const { orders: o, drivers: d } = schema;
  const data = await inAgency(agencyId, userId, async (tx) => {
    const fees = await storageFeesOf(tx, agencyId);
    const current = await figures(tx, agencyId, start, end, fees, range.from, range.to);
    const previous = await figures(tx, agencyId, prevStart, start, fees, range.prevFrom, range.from);
    const months = await tx
      .select({ month: sql<number>`extract(month from ${o.closedAt} at time zone ${tz})::int`, n: sql<number>`count(*)::int` })
      .from(o)
      .where(and(eq(o.agencyId, agencyId), eq(o.status, 'delivered'), gte(o.closedAt, dayStart(`${year}-01-01`, tz)), lt(o.closedAt, dayStart(`${Number(year) + 1}-01-01`, tz))))
      .groupBy(sql`1`);
    const drivers = await tx
      .select({
        name: d.name,
        delivered: sql<number>`count(*) filter (where ${o.status} = 'delivered')::int`,
        failed: sql<number>`count(*) filter (where ${o.status} = 'failed')::int`,
        cancelledAfterLaunch: sql<number>`count(*) filter (where ${o.status} = 'cancelled' and ${o.launchedAt} is not null)::int`,
        launched: sql<number>`count(*) filter (where ${o.launchedAt} is not null)::int`,
      })
      .from(o)
      .innerJoin(d, eq(d.id, o.driverId))
      .where(and(eq(o.agencyId, agencyId), isNotNull(o.closedAt), gte(o.closedAt, start), lt(o.closedAt, end)))
      .groupBy(d.id, d.name)
      .orderBy(desc(sql`2`))
      .limit(50);
    // Lieux : 90 jours au plus (le lieu est effacé ensuite, CDC § 8.13).
    const placeStart = new Date(Math.max(start.getTime(), Date.now() - 90 * 86_400_000));
    const places = await tx
      .select({ place: o.place, n: sql<number>`count(*)::int`, failed: sql<number>`count(*) filter (where ${o.status} = 'failed')::int` })
      .from(o)
      .where(and(eq(o.agencyId, agencyId), inArray(o.status, ['delivered', 'failed', 'cancelled']), gte(o.closedAt, placeStart), lt(o.closedAt, end), sql`${o.piiPurgedAt} is null`))
      .groupBy(o.place)
      .having(sql`count(*) >= 3`)
      .orderBy(desc(sql`count(*) filter (where ${o.status} = 'failed')::float / count(*)`), desc(sql`2`))
      .limit(10);
    return { current, previous, months, drivers, places };
  });
  return {
    currency: m.agency.currencyCode,
    decimals: await currencyDecimals(m.agency.currencyCode),
    period,
    anchor,
    today,
    range,
    year,
    ...data,
    drivers: data.drivers.map((x) => ({ name: x.name, delivered: x.delivered, ...partnerRates(x) })),
    months: Array.from({ length: 12 }, (_, i) => data.months.find((x) => x.month === i + 1)?.n ?? 0),
  };
}

export type StatsData = Awaited<ReturnType<typeof loadStats>>;
