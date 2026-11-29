import { formatOrderNumber } from '@koeda/core';
import { schema } from '@koeda/db';
import { and, asc, desc, eq, gt, isNull, or, sql } from 'drizzle-orm';
import { partnerBalances } from './balances';
import { env } from './env';
import { inAgency, type Membership } from './membership';
import { currencyDecimals, operatorsOf } from './network-data';

export type PayoutNumber = { operatorCode: string | null; operator: string; number: string; holder: string };
export type PartnerDue = { partnerId: string; partner: string; whatsapp: string; balance: number; numbers: PayoutNumber[]; lastPayoutAt: string | null; statementNumber: number | null };
export type Transfer = {
  id: string;
  partnerId: string;
  partner: string;
  whatsapp: string;
  kind: 'payout' | 'payment';
  amount: number;
  method: string;
  payoutNumber: string | null;
  holderName: string | null;
  reference: string | null;
  receiptNumber: number;
  statementNumber: number | null;
  reverses: string | null;
  reversed: boolean;
  balanceAfter: number | null;
  by: string | null;
  at: string;
};
export type Dispute = { id: string; orderId: string; number: string; partner: string; status: string; claim: string; response: string | null; at: string; closedAt: string | null; by: string | null };

/** Reversements (A-26) : à faire, partenaires débiteurs, historique des reçus (90 jours), contestations. */
export async function loadPayouts(m: Membership, userId: string, partnerId?: string) {
  const { partners: p, partnerPayoutNumbers: pn, mobileMoneyOperators: op, partnerTransfers: t, statements: st, disputes: d, orders: o, user } = schema;
  const agencyId = m.agency.id;
  const data = await inAgency(agencyId, userId, async (tx) => {
    const balances = await partnerBalances(tx, agencyId, undefined, undefined, m.agency.timezone);
    const partners = await tx.select({ id: p.id, name: p.displayName, whatsapp: p.whatsapp, status: p.status }).from(p).where(eq(p.agencyId, agencyId)).orderBy(asc(p.displayName));
    const numbers = await tx
      .select({ partnerId: pn.partnerId, operatorCode: pn.operatorCode, operator: op.name, other: pn.operatorOther, number: pn.number, holder: pn.holderName })
      .from(pn)
      .leftJoin(op, eq(op.code, pn.operatorCode))
      .where(eq(pn.agencyId, agencyId))
      .orderBy(asc(pn.position));
    const lastPayouts = await tx
      .select({ partnerId: t.partnerId, at: sql<Date>`max(${t.createdAt})` })
      .from(t)
      .where(and(eq(t.agencyId, agencyId), eq(t.kind, 'payout')))
      .groupBy(t.partnerId);
    const lastStatements = await tx
      .selectDistinctOn([st.partnerId], { partnerId: st.partnerId, number: st.number })
      .from(st)
      .where(eq(st.agencyId, agencyId))
      .orderBy(st.partnerId, desc(st.day));
    const transfers = await tx
      .select({
        id: t.id,
        partnerId: t.partnerId,
        partner: p.displayName,
        whatsapp: p.whatsapp,
        kind: t.kind,
        amount: t.amount,
        method: t.method,
        payoutNumber: t.payoutNumber,
        holderName: t.holderName,
        reference: t.reference,
        receiptNumber: t.receiptNumber,
        statementNumber: t.statementNumber,
        reverses: t.reverses,
        by: user.name,
        at: t.createdAt,
      })
      .from(t)
      .innerJoin(p, eq(p.id, t.partnerId))
      .leftJoin(user, eq(user.id, t.createdBy))
      .where(and(eq(t.agencyId, agencyId), gt(t.createdAt, sql`now() - interval '90 days'`)))
      .orderBy(desc(t.createdAt))
      .limit(300);
    const disputes = await tx
      .select({ id: d.id, orderId: d.orderId, number: o.number, partnerId: d.partnerId, partner: p.displayName, status: o.status, claim: d.claim, response: d.response, at: d.createdAt, closedAt: d.closedAt, by: user.name })
      .from(d)
      .innerJoin(o, eq(o.id, d.orderId))
      .innerJoin(p, eq(p.id, d.partnerId))
      .leftJoin(user, eq(user.id, d.openedBy))
      .where(and(eq(d.agencyId, agencyId), or(isNull(d.closedAt), gt(d.closedAt, sql`now() - interval '30 days'`))))
      .orderBy(desc(d.createdAt));
    return { balances, partners, numbers, lastPayouts, lastStatements, transfers, disputes };
  });

  const numbersOf = (id: string): PayoutNumber[] =>
    data.numbers.filter((x) => x.partnerId === id).map((x) => ({ operatorCode: x.operatorCode, operator: x.operator ?? x.other ?? '', number: x.number, holder: x.holder }));
  const due: PartnerDue[] = data.partners
    .filter((x) => (data.balances.get(x.id) ?? 0) !== 0)
    .map((x) => {
      const last = data.lastPayouts.find((l) => l.partnerId === x.id)?.at;
      return {
        partnerId: x.id,
        partner: x.name,
        whatsapp: x.whatsapp,
        balance: data.balances.get(x.id) ?? 0,
        numbers: numbersOf(x.id),
        lastPayoutAt: last ? new Date(last).toISOString() : null,
        statementNumber: data.lastStatements.find((s) => s.partnerId === x.id)?.number ?? null,
      };
    });
  const reversed = new Set(data.transfers.map((x) => x.reverses).filter(Boolean));
  return {
    currency: m.agency.currencyCode,
    decimals: await currencyDecimals(m.agency.currencyCode),
    timezone: m.agency.timezone,
    agency: m.agency.name,
    prefix: m.agency.orderPrefix,
    siteUrl: env().PUBLIC_SITE_URL ?? null,
    operators: await operatorsOf(m.agency.countryCode),
    // À faire : le plus ancien reversement en haut (jamais payé d'abord).
    toPay: due.filter((x) => x.balance > 0 && (!partnerId || x.partnerId === partnerId)).sort((a, b) => (a.lastPayoutAt ?? '').localeCompare(b.lastPayoutAt ?? '')),
    debtors: due.filter((x) => x.balance < 0 && (!partnerId || x.partnerId === partnerId)).sort((a, b) => a.balance - b.balance),
    transfers: data.transfers
      .filter((x) => !partnerId || x.partnerId === partnerId)
      .map((x) => ({ ...x, kind: x.kind as Transfer['kind'], reversed: reversed.has(x.id), balanceAfter: null, at: x.at.toISOString() })),
    disputes: data.disputes
      .filter((x) => !partnerId || x.partnerId === partnerId)
      .map((x) => ({ ...x, number: formatOrderNumber(m.agency.orderPrefix, x.number), at: x.at.toISOString(), closedAt: x.closedAt?.toISOString() ?? null })),
  };
}

export type PayoutsData = Awaited<ReturnType<typeof loadPayouts>>;

/** Solde actuel d'un partenaire (pour le reçu, juste après l'enregistrement). */
export async function balanceOf(m: Membership, userId: string, partnerId: string) {
  return inAgency(m.agency.id, userId, async (tx) => (await partnerBalances(tx, m.agency.id, undefined, [partnerId], m.agency.timezone)).get(partnerId) ?? 0);
}
