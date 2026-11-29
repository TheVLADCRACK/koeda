import { partnerBalance, storageCharges } from '@koeda/core';
import { schema, type Tx } from '@koeda/db';
import { and, eq, inArray, lt, sql } from 'drizzle-orm';

/**
 * Soldes des partenaires (CDC § 8.7.1, § 9) : Σ nets des commandes terminées − reversements + paiements reçus.
 * Le calcul en SQL reprend `orderNet` de packages/core : livrée = collecté − frais ; échec = − frais ; annulée = 0.
 */
export async function partnerBalances(tx: Tx, agencyId: string, until?: Date, partnerIds?: string[], timezone = 'UTC') {
  const { orders: o, partnerTransfers: t } = schema;
  const nets = await tx
    .select({
      partnerId: o.partnerId,
      net: sql<number>`coalesce(sum(case ${o.status} when 'delivered' then ${o.amountToCollect} - ${o.fee} when 'failed' then -${o.fee} else 0 end), 0)::bigint`,
    })
    .from(o)
    .where(
      and(
        eq(o.agencyId, agencyId),
        inArray(o.status, ['delivered', 'failed']),
        until ? lt(o.closedAt, until) : undefined,
        partnerIds ? inArray(o.partnerId, partnerIds) : undefined,
      ),
    )
    .groupBy(o.partnerId);
  const transfers = await tx
    .select({
      partnerId: t.partnerId,
      payouts: sql<number>`coalesce(sum(${t.amount}) filter (where ${t.kind} = 'payout'), 0)::bigint`,
      payments: sql<number>`coalesce(sum(${t.amount}) filter (where ${t.kind} = 'payment'), 0)::bigint`,
    })
    .from(t)
    .where(and(eq(t.agencyId, agencyId), until ? lt(t.createdAt, until) : undefined, partnerIds ? inArray(t.partnerId, partnerIds) : undefined))
    .groupBy(t.partnerId);
  // Frais de stockage échus jusqu'à la date (incluse), heure de l'agence.
  const fees = await storageFeesOf(tx, agencyId, partnerIds);
  const lastDay = localDate(new Date((until ?? new Date()).getTime() - (until ? 1 : 0)), timezone);
  const out = new Map<string, number>();
  const tr = new Map(transfers.map((x) => [x.partnerId, x]));
  const ids = new Set([...nets.map((n) => n.partnerId), ...transfers.map((x) => x.partnerId), ...fees.keys()]);
  for (const id of ids) {
    const n = Number(nets.find((x) => x.partnerId === id)?.net ?? 0);
    const x = tr.get(id);
    const storage = storageCharges(fees.get(id) ?? [], lastDay).reduce((a, ch) => a + ch.fee, 0);
    out.set(id, partnerBalance(n - storage, Number(x?.payouts ?? 0), Number(x?.payments ?? 0)));
  }
  return out;
}

export const localDate = (d: Date, timezone: string) => new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);

/** Historique des tarifs de stockage, par partenaire. */
export async function storageFeesOf(tx: Tx, agencyId: string, partnerIds?: string[]) {
  const f = schema.storageFees;
  const rows = await tx
    .select({ partnerId: f.partnerId, monthlyFee: f.monthlyFee, startsOn: f.startsOn })
    .from(f)
    .where(and(eq(f.agencyId, agencyId), partnerIds ? inArray(f.partnerId, partnerIds) : undefined))
    .orderBy(f.startsOn, f.createdAt);
  const map = new Map<string, { monthlyFee: number; startsOn: string }[]>();
  for (const r of rows) map.set(r.partnerId, [...(map.get(r.partnerId) ?? []), { monthlyFee: r.monthlyFee, startsOn: r.startsOn }]);
  return map;
}
