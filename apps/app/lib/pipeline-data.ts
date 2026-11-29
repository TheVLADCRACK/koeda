import { archiveCutoff, formatOrderNumber, nationalPhone } from '@koeda/core';
import { schema, type Tx } from '@koeda/db';
import { and, asc, desc, eq, gt, gte, inArray, isNotNull, or, sql, type SQL } from 'drizzle-orm';
import { inAgency, type Membership } from './membership';
import { currencyDecimals } from './network-data';

export type PipelineOrder = {
  id: string;
  number: string;
  partnerId: string;
  partner: string;
  type: 'delivery' | 'shipment' | 'return';
  status: 'pending' | 'in_progress' | 'delivered' | 'failed' | 'cancelled';
  origin: string;
  driverId: string | null;
  driver: string | null;
  amount: number;
  fee: number;
  shipmentCost: number | null;
  deliveryHour: number | null;
  place: string;
  phone: string; // E.164
  phoneLocal: string;
  note: string | null;
  items: { label: string; quantity: number }[];
  rescheduledText: string | null;
  flagged: boolean; // numéro en liste noire
  closeReason: { key: string | null; label: string | null; text: string | null } | null;
  createdAt: string;
  launchedAt: string | null;
  closedAt: string | null;
};
export type Reason = { id: string; key: string | null; label: string | null };
export type PipelineDriver = { id: string; name: string; places: string[] };
export type PipelineData = {
  now: string;
  cutoff: string;
  timezone: string;
  currency: string;
  decimals: number;
  orders: PipelineOrder[];
  drivers: PipelineDriver[];
  reasons: { cancel: Reason[]; failure: Reason[] };
};

/** Commandes avec partenaire, livreur, produits et dernier motif de clôture, au format du pipeline. */
export async function selectOrders(tx: Tx, prefix: string, where: SQL | undefined, opts: { limit: number; order: 'created' | 'closed' }): Promise<PipelineOrder[]> {
  const { orders: o, partners: p, drivers: d, orderItems: oi, orderEvents: ev, reasons: rs } = schema;
  const rows = await tx
    .select({
      id: o.id,
      number: o.number,
      partnerId: o.partnerId,
      partner: p.displayName,
      type: o.type,
      status: o.status,
      origin: o.origin,
      driverId: o.driverId,
      driver: d.name,
      amount: o.amountToCollect,
      fee: o.fee,
      shipmentCost: o.shipmentCost,
      deliveryHour: o.deliveryHour,
      place: o.place,
      phone: o.customerPhone,
      note: o.note,
      rescheduledText: o.rescheduledText,
      createdAt: o.createdAt,
      launchedAt: o.launchedAt,
      closedAt: o.closedAt,
      flagged: sql<boolean>`exists (select 1 from ${schema.customerFlags} f where f.agency_id = ${o.agencyId} and f.phone = ${o.customerPhone})`,
    })
    .from(o)
    .innerJoin(p, eq(p.id, o.partnerId))
    .leftJoin(d, eq(d.id, o.driverId))
    .where(where)
    .orderBy(opts.order === 'closed' ? desc(o.closedAt) : desc(o.createdAt), desc(o.number))
    .limit(opts.limit);
  const ids = rows.map((r) => r.id);
  const items = ids.length
    ? await tx.select({ orderId: oi.orderId, label: oi.label, quantity: oi.quantity }).from(oi).where(inArray(oi.orderId, ids)).orderBy(asc(oi.position))
    : [];
  const closedIds = rows.filter((r) => r.status === 'failed' || r.status === 'cancelled').map((r) => r.id);
  const closes = closedIds.length
    ? await tx
        .selectDistinctOn([ev.orderId], { orderId: ev.orderId, key: rs.defaultKey, label: rs.label, text: ev.text })
        .from(ev)
        .leftJoin(rs, eq(rs.id, ev.reasonId))
        .where(and(inArray(ev.orderId, closedIds), inArray(ev.kind, ['failed', 'cancelled', 'corrected'])))
        .orderBy(ev.orderId, desc(ev.occurredAt))
    : [];
  const itemsOf = new Map<string, { label: string; quantity: number }[]>();
  for (const it of items) {
    if (!itemsOf.has(it.orderId)) itemsOf.set(it.orderId, []);
    itemsOf.get(it.orderId)!.push({ label: it.label, quantity: it.quantity });
  }
  const closeOf = new Map(closes.map((c) => [c.orderId, { key: c.key, label: c.label, text: c.text }]));
  return rows.map((r) => ({
    ...r,
    number: formatOrderNumber(prefix, r.number),
    type: r.type as PipelineOrder['type'],
    status: r.status as PipelineOrder['status'],
    phoneLocal: nationalPhone(r.phone),
    items: itemsOf.get(r.id) ?? [],
    closeReason: closeOf.get(r.id) ?? null,
    createdAt: r.createdAt.toISOString(),
    launchedAt: r.launchedAt?.toISOString() ?? null,
    closedAt: r.closedAt?.toISOString() ?? null,
  }));
}

/** Motifs visibles de l'agence, par type. */
export async function selectReasons(tx: Tx, agencyId: string) {
  const rs = schema.reasons;
  const rows = await tx
    .select({ id: rs.id, kind: rs.kind, key: rs.defaultKey, label: rs.label })
    .from(rs)
    .where(and(eq(rs.agencyId, agencyId), eq(rs.hidden, false)))
    .orderBy(rs.position, rs.createdAt);
  const pick = (kind: string) => rows.filter((r) => r.kind === kind).map(({ id, key, label }) => ({ id, key, label }));
  return { cancel: pick('cancel'), failure: pick('failure') };
}

/**
 * Tout le pipeline (A-13) en une transaction sous RLS : commandes en attente et en cours (quel que soit leur âge),
 * terminées depuis le dernier 5 h, et reportées des 7 derniers jours. Filtres et tri se font ensuite dans le navigateur.
 */
export async function loadPipeline(m: Membership, userId: string): Promise<PipelineData> {
  const { orders: o, drivers: d } = schema;
  const agencyId = m.agency.id;
  const now = new Date();
  const cutoff = archiveCutoff(now, m.agency.timezone);
  const data = await inAgency(agencyId, userId, async (tx) => {
    const orders = await selectOrders(
      tx,
      m.agency.orderPrefix,
      and(
        eq(o.agencyId, agencyId),
        or(
          inArray(o.status, ['pending', 'in_progress']),
          gte(o.closedAt, cutoff),
          and(isNotNull(o.rescheduledText), gt(o.closedAt, sql`now() - interval '7 days'`), sql`not exists (select 1 from app.order_events e where e.order_id = ${o.id} and e.kind = 'relaunched')`),
        ),
      ),
      { limit: 3000, order: 'created' }, // shortcut: au-delà, le pipeline n'est plus lisible ; paginer si une agence dépasse 3 000 commandes ouvertes
    );
    const drivers = await tx
      .select({ id: d.id, name: d.name })
      .from(d)
      .where(and(eq(d.agencyId, agencyId), inArray(d.status, ['pending', 'active'])))
      .orderBy(d.name);
    // Quartiers habituels : lieux les plus livrés sur 30 jours (CDC § 8.3.3).
    const places = await tx
      .select({ driverId: o.driverId, place: o.place, n: sql<number>`count(*)::int` })
      .from(o)
      .where(and(eq(o.agencyId, agencyId), eq(o.status, 'delivered'), gt(o.closedAt, sql`now() - interval '30 days'`), isNotNull(o.driverId)))
      .groupBy(o.driverId, o.place)
      .orderBy(desc(sql`3`));
    const reasons = await selectReasons(tx, agencyId);
    return { orders, drivers, places, reasons };
  });

  const placesOf = new Map<string, string[]>();
  for (const pl of data.places) {
    const list = placesOf.get(pl.driverId!) ?? [];
    if (list.length < 3) list.push(pl.place);
    placesOf.set(pl.driverId!, list);
  }
  return {
    now: now.toISOString(),
    cutoff: cutoff.toISOString(),
    timezone: m.agency.timezone,
    currency: m.agency.currencyCode,
    decimals: await currencyDecimals(m.agency.currencyCode),
    orders: data.orders,
    drivers: data.drivers.map((x) => ({ ...x, places: placesOf.get(x.id) ?? [] })),
    reasons: data.reasons,
  };
}
