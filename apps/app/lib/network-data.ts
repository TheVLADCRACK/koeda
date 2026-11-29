import { schema } from '@koeda/db';
import { and, asc, desc, eq, gt, ne, sql } from 'drizzle-orm';
import { getDb } from './db';
import { inAgency, type Membership } from './membership';
import { ensureDefaultReasons } from './reasons';

export type Operator = { code: string; name: string };
export type PayoutNumber = { operatorCode: string | null; operatorOther: string | null; operatorName: string; number: string; holderName: string };
export type Partner = {
  id: string;
  displayName: string;
  type: string;
  phone: string;
  whatsapp: string;
  payoutFrequency: string;
  notes: string | null;
  status: string;
  stockEnabled: boolean;
  storage: { fee: string; startsOn: string } | null; // tarif de stockage en vigueur (unités principales)
  payouts: PayoutNumber[];
};

export async function operatorsOf(country: string): Promise<Operator[]> {
  const o = schema.mobileMoneyOperators;
  return getDb().db.select({ code: o.code, name: o.name }).from(o).where(eq(o.countryCode, country)).orderBy(asc(o.name));
}

export async function currencyDecimals(currency: string) {
  const [row] = await getDb().db.select({ d: schema.currencies.decimals }).from(schema.currencies).where(eq(schema.currencies.code, currency));
  return row?.d ?? 0;
}

/** Partenaires de l'agence avec leurs numéros de reversement (A-19). */
export async function listPartners(m: Membership, userId: string, onlyId?: string): Promise<Partner[]> {
  const { partners: p, partnerPayoutNumbers: n, mobileMoneyOperators: o } = schema;
  return inAgency(m.agency.id, userId, async (tx) => {
    const rows = await tx
      .select()
      .from(p)
      .where(onlyId ? and(eq(p.agencyId, m.agency.id), eq(p.id, onlyId)) : eq(p.agencyId, m.agency.id))
      .orderBy(asc(p.displayName));
    const numbers = await tx
      .select({ partnerId: n.partnerId, operatorCode: n.operatorCode, operatorOther: n.operatorOther, operatorName: o.name, number: n.number, holderName: n.holderName, position: n.position })
      .from(n)
      .leftJoin(o, eq(o.code, n.operatorCode))
      .where(eq(n.agencyId, m.agency.id))
      .orderBy(asc(n.position));
    const fees = await tx
      .selectDistinctOn([schema.storageFees.partnerId], { partnerId: schema.storageFees.partnerId, fee: schema.storageFees.monthlyFee, startsOn: schema.storageFees.startsOn })
      .from(schema.storageFees)
      .where(eq(schema.storageFees.agencyId, m.agency.id))
      .orderBy(schema.storageFees.partnerId, desc(schema.storageFees.startsOn), desc(schema.storageFees.createdAt));
    const decimals = await currencyDecimals(m.agency.currencyCode);
    return rows.map((r) => ({
      stockEnabled: r.stockEnabled,
      storage: ((f) => (f && f.fee > 0 ? { fee: String(f.fee / 10 ** decimals), startsOn: f.startsOn } : null))(fees.find((f) => f.partnerId === r.id)),
      id: r.id,
      displayName: r.displayName,
      type: r.type,
      phone: r.phone,
      whatsapp: r.whatsapp,
      payoutFrequency: r.payoutFrequency,
      notes: r.notes,
      status: r.status,
      payouts: numbers
        .filter((x) => x.partnerId === r.id)
        .map((x) => ({ operatorCode: x.operatorCode, operatorOther: x.operatorOther, operatorName: x.operatorName ?? x.operatorOther ?? '', number: x.number, holderName: x.holderName })),
    }));
  });
}

export type Driver = {
  id: string;
  name: string;
  phone: string;
  status: string;
  inProgress: number;
  delivered30: number;
  deliveryRate: number | null; // livrées ÷ (livrées + échecs + annulées après lancement), 30 jours
  lastSeen: string | null; // dernière ouverture de l'application (session active)
};

/** Livreurs (A-21) avec leur activité : en cours, livrées et taux de livraison sur 30 jours. */
export async function listDrivers(m: Membership, userId: string): Promise<Driver[]> {
  const { drivers: d, orders: o } = schema;
  const rows = await inAgency(m.agency.id, userId, (tx) =>
    tx
      .select({
        id: d.id,
        name: d.name,
        phone: d.phone,
        status: d.status,
        inProgress: sql<number>`count(${o.id}) filter (where ${o.status} = 'in_progress')::int`,
        delivered30: sql<number>`count(${o.id}) filter (where ${o.status} = 'delivered' and ${o.closedAt} > now() - interval '30 days')::int`,
        closed30: sql<number>`count(${o.id}) filter (where ${o.closedAt} > now() - interval '30 days' and ${o.launchedAt} is not null and ${o.status} in ('delivered', 'failed', 'cancelled'))::int`,
        lastSeen: sql<string | null>`(select max(s.last_seen_at) from app.driver_sessions s where s.driver_id = ${d.id} and s.revoked_at is null)`,
      })
      .from(d)
      .leftJoin(o, and(eq(o.driverId, d.id), eq(o.agencyId, d.agencyId)))
      .where(and(eq(d.agencyId, m.agency.id), ne(d.status, 'deleted')))
      .groupBy(d.id)
      .orderBy(asc(d.name)),
  );
  return rows.map(({ closed30, lastSeen, ...r }) => ({ ...r, lastSeen: lastSeen ? new Date(lastSeen).toISOString() : null, deliveryRate: closed30 ? r.delivered30 / closed30 : null }));
}

export type Zone = { id: string; name: string; fee: number; places: { id: string; place: string }[] };

export async function listZones(m: Membership, userId: string): Promise<Zone[]> {
  const { zones: z, zonePlaces: zp } = schema;
  return inAgency(m.agency.id, userId, async (tx) => {
    const zones = await tx.select().from(z).where(eq(z.agencyId, m.agency.id)).orderBy(asc(z.fee), asc(z.name));
    const places = await tx.select().from(zp).where(eq(zp.agencyId, m.agency.id)).orderBy(asc(zp.place));
    return zones.map((x) => ({
      id: x.id,
      name: x.name,
      fee: x.fee,
      places: places.filter((p) => p.zoneId === x.id).map((p) => ({ id: p.id, place: p.place })),
    }));
  });
}

export type Reason = { id: string; kind: 'cancel' | 'failure'; defaultKey: string | null; label: string | null; hidden: boolean };

export async function listReasons(m: Membership, userId: string): Promise<Reason[]> {
  const r = schema.reasons;
  return inAgency(m.agency.id, userId, async (tx) => {
    await ensureDefaultReasons(tx, m.agency.id); // agences créées avant le lot 2
    const rows = await tx.select().from(r).where(eq(r.agencyId, m.agency.id)).orderBy(asc(r.position), asc(r.createdAt));
    return rows.map((x) => ({ id: x.id, kind: x.kind as Reason['kind'], defaultKey: x.defaultKey, label: x.label, hidden: x.hidden }));
  });
}

export type PartnerStats = { received: number; delivered: number; failed: number; cancelledAfterLaunch: number; launched: number; fees: number };

/** Indicateurs des 30 derniers jours par partenaire (CDC § 8.2.2), en une requête groupée. */
export async function partnerStats(m: Membership, userId: string): Promise<Record<string, PartnerStats>> {
  const o = schema.orders;
  const rows = await inAgency(m.agency.id, userId, (tx) =>
    tx
      .select({
        partnerId: o.partnerId,
        received: sql<number>`count(*)::int`,
        delivered: sql<number>`count(*) filter (where ${o.status} = 'delivered')::int`,
        failed: sql<number>`count(*) filter (where ${o.status} = 'failed')::int`,
        cancelledAfterLaunch: sql<number>`count(*) filter (where ${o.status} = 'cancelled' and ${o.launchedAt} is not null)::int`,
        launched: sql<number>`count(*) filter (where ${o.launchedAt} is not null)::int`,
        // Frais facturés : livrées et échecs (le stockage s'ajoutera au lot 6).
        fees: sql<number>`coalesce(sum(${o.fee}) filter (where ${o.status} in ('delivered', 'failed')), 0)::bigint`,
      })
      .from(o)
      .where(and(eq(o.agencyId, m.agency.id), gt(o.createdAt, sql`now() - interval '30 days'`)))
      .groupBy(o.partnerId),
  );
  return Object.fromEntries(rows.map(({ partnerId, ...s }) => [partnerId, { ...s, fees: Number(s.fees) }]));
}
