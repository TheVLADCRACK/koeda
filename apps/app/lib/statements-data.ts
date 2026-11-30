import { formatOrderNumber, moneyTotals, orderNet, storageCharges } from '@koeda/core';
import { schema, type Tx } from '@koeda/db';
import { and, asc, eq, gte, inArray, lt } from 'drizzle-orm';
import { partnerBalances, storageFeesOf } from './balances';
import { env } from './env';
import { inAgency, type Membership } from './membership';
import { businessDay } from './money-day';
import { currencyDecimals } from './network-data';

export type StatementLine = { id?: string; number: string; items: string; place: string; status: string; type: string; collected: number; fee: number; net: number };
export type StatementSummary = {
  partnerId: string;
  partner: string;
  whatsapp: string;
  payout: { operator: string; number: string; holder: string } | null;
  received: number;
  delivered: number;
  failed: number;
  cancelled: number;
  shipments: number;
  collected: number;
  fees: number;
  net: number;
  previous: number; // solde des jours précédents
  balance: number; // à reverser (négatif : le partenaire doit)
  number: number | null;
  sentAt: string | null;
};

/**
 * Relevés du soir (A-25), calculés à la demande : partenaires actifs dans la journée, totaux et lignes.
 * Rien n'est préparé par le serveur ; le document (PDF, WhatsApp) est produit dans le navigateur.
 */
export async function loadStatements(
  m: Pick<Membership, 'agency'>,
  userId: string,
  dayParam?: string,
  selected?: string,
  // Espace partenaire : transaction limitée par la RLS à SES lignes (lib/partner.ts).
  run: <T>(fn: (tx: Tx) => Promise<T>) => Promise<T> = (fn) => inAgency(m.agency.id, userId, fn),
) {
  const day = businessDay(m.agency.timezone, dayParam);
  const { orders: o, orderItems: oi, partners: p, partnerPayoutNumbers: pn, mobileMoneyOperators: op, statements: st } = schema;
  const agencyId = m.agency.id;
  const data = await run(async (tx) => {
    const orders = await tx
      .select({ id: o.id, partnerId: o.partnerId, number: o.number, status: o.status, type: o.type, amount: o.amountToCollect, fee: o.fee, place: o.place, createdAt: o.createdAt, closedAt: o.closedAt })
      .from(o)
      .where(and(eq(o.agencyId, agencyId), inArray(o.status, ['delivered', 'failed', 'cancelled']), gte(o.closedAt, day.start), lt(o.closedAt, day.end)))
      .orderBy(asc(o.number));
    // Partenaires actifs : commandes terminées dans la journée, ou frais de stockage échus ce jour-là.
    const fees = await storageFeesOf(tx, agencyId);
    const charged = [...fees.entries()].filter(([, rows]) => storageCharges(rows, day.day).some((ch) => ch.on === day.day)).map(([id]) => id);
    const partnerIds = [...new Set([...orders.map((x) => x.partnerId), ...charged])];
    if (!partnerIds.length) return null;
    const partners = await tx.select({ id: p.id, name: p.displayName, whatsapp: p.whatsapp }).from(p).where(inArray(p.id, partnerIds)).orderBy(asc(p.displayName));
    const payouts = await tx
      .select({ partnerId: pn.partnerId, operator: op.name, other: pn.operatorOther, number: pn.number, holder: pn.holderName, position: pn.position })
      .from(pn)
      .leftJoin(op, eq(op.code, pn.operatorCode))
      .where(inArray(pn.partnerId, partnerIds))
      .orderBy(asc(pn.position));
    const balances = await partnerBalances(tx, agencyId, day.end, partnerIds, m.agency.timezone);
    const sent = await tx.select({ partnerId: st.partnerId, number: st.number, sentAt: st.sentAt }).from(st).where(and(eq(st.agencyId, agencyId), eq(st.day, day.day), inArray(st.partnerId, partnerIds)));
    const selectedId = selected && partnerIds.includes(selected) ? selected : undefined;
    const lineOrders = selectedId ? orders.filter((x) => x.partnerId === selectedId) : [];
    const items = lineOrders.length
      ? await tx.select({ orderId: oi.orderId, label: oi.label, quantity: oi.quantity }).from(oi).where(inArray(oi.orderId, lineOrders.map((x) => x.id))).orderBy(asc(oi.position))
      : [];
    // Commandes reçues dans la journée (créées), même si elles ne sont pas encore terminées.
    const received = await tx
      .select({ partnerId: o.partnerId, id: o.id })
      .from(o)
      .where(and(eq(o.agencyId, agencyId), inArray(o.partnerId, partnerIds), gte(o.createdAt, day.start), lt(o.createdAt, day.end)));
    return { orders, partners, payouts, balances, sent, selectedId, lineOrders, items, received, fees };
  });

  const base = { currency: m.agency.currencyCode, decimals: await currencyDecimals(m.agency.currencyCode), timezone: m.agency.timezone, day: day.day, isToday: day.isToday, agency: m.agency.name, prefix: m.agency.orderPrefix, siteUrl: env().PUBLIC_SITE_URL ?? null };
  if (!data) return { ...base, summaries: [] as StatementSummary[], selected: null, lines: [] as StatementLine[] };

  const summaries: StatementSummary[] = data.partners.map((pt) => {
    const list = data.orders.filter((x) => x.partnerId === pt.id);
    const base = moneyTotals(list);
    const storage = storageCharges(data.fees.get(pt.id) ?? [], day.day).filter((ch) => ch.on === day.day).reduce((a, ch) => a + ch.fee, 0);
    const totals = { ...base, fees: base.fees + storage, net: base.net - storage };
    const balance = data.balances.get(pt.id) ?? 0;
    const pay = data.payouts.find((x) => x.partnerId === pt.id);
    const sent = data.sent.find((x) => x.partnerId === pt.id);
    return {
      partnerId: pt.id,
      partner: pt.name,
      whatsapp: pt.whatsapp,
      payout: pay ? { operator: pay.operator ?? pay.other ?? '', number: pay.number, holder: pay.holder } : null,
      received: data.received.filter((x) => x.partnerId === pt.id).length,
      delivered: list.filter((x) => x.status === 'delivered').length,
      failed: list.filter((x) => x.status === 'failed').length,
      cancelled: list.filter((x) => x.status === 'cancelled').length,
      shipments: list.filter((x) => x.type === 'shipment' && x.status === 'delivered').length,
      collected: totals.collected,
      fees: totals.fees,
      net: totals.net,
      previous: balance - totals.net,
      balance,
      number: sent?.number ?? null,
      sentAt: sent?.sentAt?.toISOString() ?? null,
    };
  });
  const storageToday = data.selectedId ? storageCharges(data.fees.get(data.selectedId) ?? [], day.day).filter((ch) => ch.on === day.day) : [];
  const lines: StatementLine[] = data.lineOrders.map((x) => ({
    id: x.id,
    number: formatOrderNumber(m.agency.orderPrefix, x.number),
    items: data.items.filter((it) => it.orderId === x.id).map((it) => `${it.label} × ${it.quantity}`).join(', '),
    place: x.place,
    status: x.status,
    type: x.type,
    collected: x.status === 'delivered' ? x.amount : 0,
    fee: x.status === 'cancelled' ? 0 : x.fee,
    net: orderNet({ status: x.status, amount: x.amount, fee: x.fee }),
  }));
  for (const ch of storageToday) lines.push({ number: '—', items: 'storage', place: '', status: 'storage', type: 'storage', collected: 0, fee: ch.fee, net: -ch.fee });
  return { ...base, summaries, selected: summaries.find((s) => s.partnerId === data.selectedId) ?? null, lines };
}

export type StatementsData = Awaited<ReturnType<typeof loadStatements>>;
