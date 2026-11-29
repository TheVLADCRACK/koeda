import { schema } from '@koeda/db';
import { and, asc, desc, eq, gte, isNotNull, lt, ne, sql } from 'drizzle-orm';
import { localDate } from './balances';
import { inAgency, type Membership } from './membership';
import { currencyDecimals } from './network-data';
import { archiveCutoff } from '@koeda/core';

export type PersonKey = { memberId: string | null; driverId: string | null };
export type HrRow = PersonKey & {
  key: string;
  name: string;
  role: string; // libellé du rôle ou « driver »
  hiredOn: string | null;
  salary: number | null;
  notes: string | null;
  bonuses: number; // primes du mois
  deliveries: number; // livraisons réussies du mois (livreurs)
  commissions: number | null; // null : pas un livreur ou commission désactivée
  net: number;
  paid: { net: number; at: string } | null;
};
export type Bonus = { id: string; amount: number; reason: string; on: string; by: string | null; reverses: string | null; reversed: boolean };

const monthStart = (month: string, tz: string) => archiveCutoff(new Date(`${month}-01T12:00:00Z`), tz);
const nextMonth = (month: string) => {
  const [y, m] = month.split('-').map(Number) as [number, number];
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
};

/**
 * Salaires, primes et paie du mois (CDC § 8.20) : salaire fixe + primes + commissions = net à payer, calculé à la demande.
 * Le paiement se fait hors de Koeda ; « payé » fige le montant.
 */
export async function loadHr(m: Membership, userId: string, monthParam?: string) {
  const tz = m.agency.timezone;
  const current = localDate(new Date(Date.now() - 5 * 3_600_000), tz).slice(0, 7);
  const month = monthParam && /^\d{4}-\d{2}$/.test(monthParam) && monthParam <= current ? monthParam : current;
  const start = monthStart(month, tz);
  const end = monthStart(nextMonth(month), tz);
  const agencyId = m.agency.id;
  const { members: mb, user, drivers: d, employeeFiles: f, bonuses: b, payrollPayments: pp, orders: o } = schema;
  const data = await inAgency(agencyId, userId, async (tx) => {
    const members = await tx
      .select({ id: mb.id, name: user.name, isOwner: mb.isOwner, role: mb.roleLabel })
      .from(mb)
      .innerJoin(user, eq(user.id, mb.userId))
      .where(eq(mb.agencyId, agencyId))
      .orderBy(asc(user.name));
    const drivers = await tx.select({ id: d.id, name: d.name }).from(d).where(and(eq(d.agencyId, agencyId), ne(d.status, 'deleted'))).orderBy(asc(d.name));
    const files = await tx.select().from(f).where(eq(f.agencyId, agencyId));
    const bonusSums = await tx
      .select({ memberId: b.memberId, driverId: b.driverId, n: sql<number>`coalesce(sum(${b.amount}), 0)::bigint` })
      .from(b)
      .where(and(eq(b.agencyId, agencyId), gte(b.on, `${month}-01`), lt(b.on, `${nextMonth(month)}-01`)))
      .groupBy(b.memberId, b.driverId);
    const deliveries = await tx
      .select({ driverId: o.driverId, n: sql<number>`count(*)::int` })
      .from(o)
      .where(and(eq(o.agencyId, agencyId), eq(o.status, 'delivered'), isNotNull(o.driverId), gte(o.closedAt, start), lt(o.closedAt, end)))
      .groupBy(o.driverId);
    const paid = await tx.select().from(pp).where(and(eq(pp.agencyId, agencyId), eq(pp.month, `${month}-01`)));
    return { members, drivers, files, bonusSums, deliveries, paid };
  });
  const commission = m.agency.driverCommission;
  const row = (key: PersonKey, name: string, role: string): HrRow => {
    const file = data.files.find((x) => (key.memberId ? x.memberId === key.memberId : x.driverId === key.driverId));
    const bonuses = Number(data.bonusSums.find((x) => (key.memberId ? x.memberId === key.memberId : x.driverId === key.driverId))?.n ?? 0);
    const deliveries = key.driverId ? (data.deliveries.find((x) => x.driverId === key.driverId)?.n ?? 0) : 0;
    const commissions = key.driverId && commission ? deliveries * commission : null;
    const p = data.paid.find((x) => (key.memberId ? x.memberId === key.memberId : x.driverId === key.driverId));
    return {
      ...key,
      key: key.memberId ? `m:${key.memberId}` : `d:${key.driverId}`,
      name,
      role,
      hiredOn: file?.hiredOn ?? null,
      salary: file?.salary ?? null,
      notes: file?.notes ?? null,
      bonuses,
      deliveries,
      commissions,
      net: (file?.salary ?? 0) + bonuses + (commissions ?? 0),
      paid: p ? { net: p.net, at: p.createdAt.toISOString() } : null,
    };
  };
  return {
    month,
    current,
    currency: m.agency.currencyCode,
    decimals: await currencyDecimals(m.agency.currencyCode),
    commission,
    agency: m.agency.name,
    rows: [
      ...data.drivers.map((x) => row({ memberId: null, driverId: x.id }, x.name, 'driver')),
      ...data.members.map((x) => row({ memberId: x.id, driverId: null }, x.name, x.isOwner ? 'owner' : (x.role ?? 'member'))),
    ],
  };
}

export type HrData = Awaited<ReturnType<typeof loadHr>>;

/** Primes d'une personne (fiche employé), les plus récentes d'abord. */
export async function loadBonuses(m: Membership, userId: string, key: PersonKey): Promise<Bonus[]> {
  const { bonuses: b, user } = schema;
  const rows = await inAgency(m.agency.id, userId, (tx) =>
    tx
      .select({ id: b.id, amount: b.amount, reason: b.reason, on: b.on, by: user.name, reverses: b.reverses })
      .from(b)
      .leftJoin(user, eq(user.id, b.createdBy))
      .where(and(eq(b.agencyId, m.agency.id), key.memberId ? eq(b.memberId, key.memberId) : eq(b.driverId, key.driverId!)))
      .orderBy(desc(b.on), desc(b.createdAt))
      .limit(100),
  );
  const reversed = new Set(rows.map((r) => r.reverses).filter(Boolean));
  return rows.map((r) => ({ ...r, reversed: reversed.has(r.id) }));
}
