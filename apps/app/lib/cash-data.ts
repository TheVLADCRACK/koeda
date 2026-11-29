import { driverRemaining } from '@koeda/core';
import { schema } from '@koeda/db';
import { and, asc, desc, eq, gte, inArray, isNotNull, isNull, lt, ne, or, sql } from 'drizzle-orm';
import { inAgency, type Membership } from './membership';
import { currencyDecimals } from './network-data';
import { businessDay } from './money-day';

export type CashRow = {
  driverId: string;
  name: string;
  status: string;
  received: number;
  delivered: number;
  failed: number;
  cancelled: number;
  collectedDay: number;
  handedDay: number;
  handoversDay: number;
  previous: number; // reste des journées précédentes
  lossesDay: number;
  remaining: number;
  parcels: number;
  parcelsOld: number; // chez le livreur depuis plus de 48 h
};

/** Chiffres de caisse par livreur pour une journée (CDC § 8.6, § 9), en quelques requêtes groupées. */
async function cashRows(m: Membership, userId: string, start: Date, end: Date, onlyDriver?: string): Promise<CashRow[]> {
  const { drivers: d, orders: o, cashHandovers: h, cashDiscrepancies: x, parcelReturns: pr } = schema;
  const agencyId = m.agency.id;
  return inAgency(agencyId, userId, async (tx) => {
    const drivers = await tx
      .select({ id: d.id, name: d.name, status: d.status })
      .from(d)
      .where(and(eq(d.agencyId, agencyId), ne(d.status, 'deleted'), onlyDriver ? eq(d.id, onlyDriver) : undefined))
      .orderBy(asc(d.name));
    if (!drivers.length) return [];
    const ids = drivers.map((r) => r.id);
    const orderStats = await tx
      .select({
        driverId: o.driverId,
        received: sql<number>`count(*) filter (where ${o.launchedAt} >= ${start} and ${o.launchedAt} < ${end})::int`,
        delivered: sql<number>`count(*) filter (where ${o.status} = 'delivered' and ${o.closedAt} >= ${start} and ${o.closedAt} < ${end})::int`,
        failed: sql<number>`count(*) filter (where ${o.status} = 'failed' and ${o.closedAt} >= ${start} and ${o.closedAt} < ${end})::int`,
        cancelled: sql<number>`count(*) filter (where ${o.status} = 'cancelled' and ${o.launchedAt} is not null and ${o.closedAt} >= ${start} and ${o.closedAt} < ${end})::int`,
        collectedDay: sql<number>`coalesce(sum(${o.amountToCollect}) filter (where ${o.status} = 'delivered' and ${o.closedAt} >= ${start} and ${o.closedAt} < ${end}), 0)::bigint`,
        collectedBefore: sql<number>`coalesce(sum(${o.amountToCollect}) filter (where ${o.status} = 'delivered' and ${o.closedAt} < ${start}), 0)::bigint`,
      })
      .from(o)
      .where(and(eq(o.agencyId, agencyId), inArray(o.driverId, ids)))
      .groupBy(o.driverId);
    const handovers = await tx
      .select({
        driverId: h.driverId,
        day: sql<number>`coalesce(sum(${h.amount}) filter (where ${h.createdAt} >= ${start} and ${h.createdAt} < ${end}), 0)::bigint`,
        dayCount: sql<number>`count(*) filter (where ${h.createdAt} >= ${start} and ${h.createdAt} < ${end} and ${h.amount} > 0)::int`,
        before: sql<number>`coalesce(sum(${h.amount}) filter (where ${h.createdAt} < ${start}), 0)::bigint`,
      })
      .from(h)
      .where(and(eq(h.agencyId, agencyId), inArray(h.driverId, ids), lt(h.createdAt, end)))
      .groupBy(h.driverId);
    const losses = await tx
      .select({
        driverId: x.driverId,
        day: sql<number>`coalesce(sum(${x.amount}) filter (where ${x.decidedAt} >= ${start} and ${x.decidedAt} < ${end}), 0)::bigint`,
        before: sql<number>`coalesce(sum(${x.amount}) filter (where ${x.decidedAt} < ${start}), 0)::bigint`,
      })
      .from(x)
      .where(and(eq(x.agencyId, agencyId), inArray(x.driverId, ids), eq(x.decision, 'loss'), lt(x.decidedAt, end)))
      .groupBy(x.driverId);
    // Colis à rendre : échecs et annulations après lancement, pas encore rapportés au dépôt.
    const parcels = await tx
      .select({
        driverId: o.driverId,
        n: sql<number>`count(*)::int`,
        old: sql<number>`count(*) filter (where ${o.closedAt} < now() - interval '48 hours')::int`,
      })
      .from(o)
      .leftJoin(pr, eq(pr.orderId, o.id))
      .where(
        and(
          eq(o.agencyId, agencyId),
          inArray(o.driverId, ids),
          isNull(pr.id),
          or(eq(o.status, 'failed'), and(eq(o.status, 'cancelled'), isNotNull(o.launchedAt))),
          lt(o.closedAt, end),
        ),
      )
      .groupBy(o.driverId);
    const by = <T extends { driverId: string | null }>(rows: T[]) => new Map(rows.map((r) => [r.driverId, r]));
    const os = by(orderStats);
    const hs = by(handovers);
    const ls = by(losses);
    const ps = by(parcels);
    return drivers.map((dr) => {
      const s = os.get(dr.id);
      const hd = hs.get(dr.id);
      const lo = ls.get(dr.id);
      const p = ps.get(dr.id);
      const previous = driverRemaining(Number(s?.collectedBefore ?? 0), Number(hd?.before ?? 0), Number(lo?.before ?? 0));
      const collectedDay = Number(s?.collectedDay ?? 0);
      const handedDay = Number(hd?.day ?? 0);
      const lossesDay = Number(lo?.day ?? 0);
      return {
        driverId: dr.id,
        name: dr.name,
        status: dr.status,
        received: s?.received ?? 0,
        delivered: s?.delivered ?? 0,
        failed: s?.failed ?? 0,
        cancelled: s?.cancelled ?? 0,
        collectedDay,
        handedDay,
        handoversDay: hd?.dayCount ?? 0,
        previous,
        lossesDay,
        remaining: previous + collectedDay - handedDay - lossesDay,
        parcels: p?.n ?? 0,
        parcelsOld: p?.old ?? 0,
      };
    });
  });
}

const money = async (m: Membership) => ({ currency: m.agency.currencyCode, decimals: await currencyDecimals(m.agency.currencyCode), timezone: m.agency.timezone });

/** Caisse du jour (A-23) : un livreur par ligne, seulement ceux qui ont une activité, un reste ou des colis. */
export async function loadCashDay(m: Membership, userId: string, dayParam?: string) {
  const day = businessDay(m.agency.timezone, dayParam);
  const rows = (await cashRows(m, userId, day.start, day.end)).filter(
    (r) => r.received || r.delivered || r.failed || r.cancelled || r.handedDay || r.remaining || r.parcels,
  );
  return { ...(await money(m)), day: day.day, isToday: day.isToday, rows };
}

export type DriverCash = Awaited<ReturnType<typeof loadDriverCash>>;

/** Fiche de caisse d'un livreur (A-24) : chiffres, colis à rendre, versements et écarts de la journée. */
export async function loadDriverCash(m: Membership, userId: string, driverId: string, dayParam?: string) {
  const day = businessDay(m.agency.timezone, dayParam);
  const [row] = await cashRows(m, userId, day.start, day.end, driverId);
  if (!row) return null;
  const { orders: o, orderItems: oi, partners: p, parcelReturns: pr, cashHandovers: h, cashDiscrepancies: x, user, orderEvents: ev, reasons: rs } = schema;
  const agencyId = m.agency.id;
  const detail = await inAgency(agencyId, userId, async (tx) => {
    const parcels = await tx
      .select({ id: o.id, number: o.number, status: o.status, partner: p.displayName, closedAt: o.closedAt })
      .from(o)
      .innerJoin(p, eq(p.id, o.partnerId))
      .leftJoin(pr, eq(pr.orderId, o.id))
      .where(
        and(
          eq(o.agencyId, agencyId),
          eq(o.driverId, driverId),
          isNull(pr.id),
          or(eq(o.status, 'failed'), and(eq(o.status, 'cancelled'), isNotNull(o.launchedAt))),
          lt(o.closedAt, day.end),
        ),
      )
      .orderBy(asc(o.closedAt))
      .limit(200);
    const ids = parcels.map((x2) => x2.id);
    const items = ids.length ? await tx.select({ orderId: oi.orderId, label: oi.label, quantity: oi.quantity }).from(oi).where(inArray(oi.orderId, ids)) : [];
    const reasons = ids.length
      ? await tx
          .selectDistinctOn([ev.orderId], { orderId: ev.orderId, key: rs.defaultKey, label: rs.label })
          .from(ev)
          .leftJoin(rs, eq(rs.id, ev.reasonId))
          .where(and(inArray(ev.orderId, ids), inArray(ev.kind, ['failed', 'cancelled'])))
          .orderBy(ev.orderId, desc(ev.occurredAt))
      : [];
    const handovers = await tx
      .select({ id: h.id, number: h.number, amount: h.amount, reverses: h.reverses, at: h.createdAt, by: user.name })
      .from(h)
      .leftJoin(user, eq(user.id, h.createdBy))
      .where(and(eq(h.agencyId, agencyId), eq(h.driverId, driverId), gte(h.createdAt, day.start), lt(h.createdAt, day.end)))
      .orderBy(desc(h.createdAt));
    const reversed = new Set((await tx.select({ id: h.reverses }).from(h).where(and(eq(h.agencyId, agencyId), eq(h.driverId, driverId), isNotNull(h.reverses)))).map((r) => r.id));
    const discrepancies = await tx
      .select({ id: x.id, amount: x.amount, reason: x.reason, decision: x.decision, at: x.createdAt, decidedAt: x.decidedAt })
      .from(x)
      .where(and(eq(x.agencyId, agencyId), eq(x.driverId, driverId), or(isNull(x.decision), and(gte(x.decidedAt, day.start), lt(x.decidedAt, day.end)))))
      .orderBy(desc(x.createdAt));
    return { parcels, items, reasons, handovers, reversed, discrepancies };
  });
  return {
    ...(await money(m)),
    prefix: m.agency.orderPrefix,
    day: day.day,
    isToday: day.isToday,
    row,
    parcels: detail.parcels.map((pc) => ({
      id: pc.id,
      number: pc.number,
      status: pc.status,
      partner: pc.partner,
      closedAt: pc.closedAt!.toISOString(),
      daysHeld: Math.floor((Date.now() - pc.closedAt!.getTime()) / 86_400_000), // chez le livreur depuis
      items: detail.items.filter((it) => it.orderId === pc.id).map(({ label, quantity }) => ({ label, quantity })),
      reason: detail.reasons.find((r) => r.orderId === pc.id) ?? null,
    })),
    handovers: detail.handovers.map((hv) => ({ ...hv, at: hv.at.toISOString(), reversed: detail.reversed.has(hv.id) })),
    discrepancies: detail.discrepancies.map((ds) => ({ ...ds, at: ds.at.toISOString(), decidedAt: ds.decidedAt?.toISOString() ?? null })),
  };
}
