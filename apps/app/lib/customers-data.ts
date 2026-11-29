import { displayPhone } from '@koeda/core';
import { schema, type Tx } from '@koeda/db';
import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import { inAgency, type Membership } from './membership';

export type CustomerStats = { total: number; delivered: number; failed: number; cancelled: number };
export type CustomerFlag = { id: string; phone: string; display: string; reason: string; by: string | null; createdAt: string; stats: CustomerStats };

/** Historique d'un ou plusieurs numéros dans l'agence : commandes reçues et leur issue. */
async function statsOf(tx: Tx, agencyId: string, phones: string[]) {
  const o = schema.orders;
  const rows = phones.length
    ? await tx
        .select({
          phone: o.customerPhone,
          total: sql<number>`count(*)::int`,
          delivered: sql<number>`count(*) filter (where ${o.status} = 'delivered')::int`,
          failed: sql<number>`count(*) filter (where ${o.status} = 'failed')::int`,
          cancelled: sql<number>`count(*) filter (where ${o.status} = 'cancelled')::int`,
        })
        .from(o)
        .where(and(eq(o.agencyId, agencyId), inArray(o.customerPhone, phones)))
        .groupBy(o.customerPhone)
    : [];
  return new Map(rows.map(({ phone, ...s }) => [phone, s]));
}

const NONE: CustomerStats = { total: 0, delivered: 0, failed: 0, cancelled: 0 };

/** Liste noire de l'agence (Paramètres › Clients signalés), la plus récente en haut. */
export async function listFlags(m: Membership, userId: string): Promise<CustomerFlag[]> {
  const { customerFlags: f, user } = schema;
  return inAgency(m.agency.id, userId, async (tx) => {
    const rows = await tx
      .select({ id: f.id, phone: f.phone, reason: f.reason, by: user.name, createdAt: f.createdAt })
      .from(f)
      .leftJoin(user, eq(user.id, f.createdBy))
      .where(eq(f.agencyId, m.agency.id))
      .orderBy(desc(f.createdAt));
    const stats = await statsOf(tx, m.agency.id, rows.map((r) => r.phone));
    return rows.map((r) => ({ ...r, display: displayPhone(r.phone), createdAt: r.createdAt.toISOString(), stats: stats.get(r.phone) ?? NONE }));
  });
}

/** Le numéro est-il signalé ? Si oui : motif, auteur, date et historique, pour l'avertissement à la création (CDC § 8.3.1). */
export async function flagOf(agencyId: string, userId: string, phone: string): Promise<Omit<CustomerFlag, 'id' | 'display'> | null> {
  const { customerFlags: f, user } = schema;
  return inAgency(agencyId, userId, async (tx) => {
    const [row] = await tx
      .select({ phone: f.phone, reason: f.reason, by: user.name, createdAt: f.createdAt })
      .from(f)
      .leftJoin(user, eq(user.id, f.createdBy))
      .where(and(eq(f.agencyId, agencyId), eq(f.phone, phone)));
    if (!row) return null;
    const stats = await statsOf(tx, agencyId, [phone]);
    return { ...row, createdAt: row.createdAt.toISOString(), stats: stats.get(phone) ?? NONE };
  });
}
