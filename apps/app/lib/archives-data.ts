import { archiveCutoff, CLOSED_STATUSES } from '@koeda/core';
import { schema } from '@koeda/db';
import { and, eq, gte, ilike, inArray, like, lt, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import { inAgency, type Membership } from './membership';
import { currencyDecimals } from './network-data';
import { selectOrders, selectReasons, type PipelineData } from './pipeline-data';

export const PAGE = 200;
const filtersSchema = z.object({
  q: z.string().trim().max(80).catch(''),
  days: z.enum(['7', '30', '90']).catch('7'),
  partner: z.uuid().or(z.literal('')).catch(''),
  driver: z.uuid().or(z.literal('')).catch(''),
  status: z.enum(['', ...CLOSED_STATUSES]).catch(''),
  type: z.enum(['', 'delivery', 'shipment', 'return']).catch(''),
  n: z.coerce.number().int().min(PAGE).max(2000).catch(PAGE),
});
export type ArchiveFilters = z.infer<typeof filtersSchema>;
export const parseArchiveFilters = (raw: Record<string, string | string[] | undefined>) =>
  filtersSchema.parse(Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v ?? undefined])));

export type ArchivesData = PipelineData & {
  hasMore: boolean;
  partners: [string, string][];
  driverOptions: [string, string][];
};

const escapeLike = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

/**
 * Archives (A-18) : commandes terminées avant le dernier 5 h, sur 7, 30 ou 90 jours.
 * Recherche et filtres en base (les archives grossissent), 200 lignes par page.
 */
export async function loadArchives(m: Membership, userId: string, f: ArchiveFilters): Promise<ArchivesData> {
  const { orders: o, partners: p, drivers: d, orderItems: oi } = schema;
  const agencyId = m.agency.id;
  const now = new Date();
  const cutoff = archiveCutoff(now, m.agency.timezone);
  const since = new Date(now.getTime() - Number(f.days) * 86_400_000);

  const conditions = [
    eq(o.agencyId, agencyId),
    inArray(o.status, f.status ? [f.status] : [...CLOSED_STATUSES]),
    lt(o.closedAt, cutoff),
    gte(o.closedAt, since),
    f.partner ? eq(o.partnerId, f.partner) : undefined,
    f.driver ? eq(o.driverId, f.driver) : undefined,
    f.type ? eq(o.type, f.type) : undefined,
  ];
  if (f.q) {
    const text = `%${escapeLike(f.q)}%`;
    const digits = f.q.replace(/\D/g, '');
    conditions.push(
      or(
        ilike(p.displayName, text),
        ilike(o.place, text),
        ilike(d.name, text),
        sql`exists (select 1 from ${oi} where ${oi.orderId} = ${o.id} and ${oi.label} ilike ${text})`,
        // « AWA-00012 » ou « 12 » : le numéro de commande ; 3 chiffres ou plus : aussi le téléphone, même partiel.
        digits ? eq(o.number, Number(digits.slice(-9))) : undefined,
        digits.length >= 3 ? like(o.customerPhone, `%${digits}%`) : undefined,
      ),
    );
  }

  const data = await inAgency(agencyId, userId, async (tx) => {
    const orders = await selectOrders(tx, m.agency.orderPrefix, and(...conditions), { limit: f.n + 1, order: 'closed' });
    const partners = await tx.select({ id: p.id, name: p.displayName }).from(p).where(eq(p.agencyId, agencyId)).orderBy(p.displayName);
    const drivers = await tx
      .select({ id: d.id, name: d.name })
      .from(d)
      .where(and(eq(d.agencyId, agencyId), inArray(d.status, ['pending', 'active', 'suspended'])))
      .orderBy(d.name);
    const reasons = await selectReasons(tx, agencyId);
    return { orders, partners, drivers, reasons };
  });

  return {
    now: now.toISOString(),
    cutoff: cutoff.toISOString(),
    timezone: m.agency.timezone,
    currency: m.agency.currencyCode,
    decimals: await currencyDecimals(m.agency.currencyCode),
    orders: data.orders.slice(0, f.n),
    hasMore: data.orders.length > f.n,
    drivers: [], // pas d'affectation depuis les archives
    reasons: data.reasons,
    partners: data.partners.map((x) => [x.id, x.name]),
    driverOptions: data.drivers.map((x) => [x.id, x.name]),
  };
}
