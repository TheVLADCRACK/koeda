import { formatOrderNumber, normalizePlace } from '@koeda/core';
import { schema, type Tx } from '@koeda/db';
import { and, desc, eq, gte, inArray, isNotNull, lt, sql } from 'drizzle-orm';
import { inAgency, type Membership } from './membership';
import { currencyDecimals } from './network-data';

export type JournalGroup = 'orders' | 'money' | 'stock' | 'team';
export type JournalEntry = { id: string; at: string; actorId: string | null; actor: string | null; group: JournalGroup; kind: string; data: Record<string, string | number | null> };
export type JournalFilters = { period: 'today' | 'week' | 'month'; actor: string; group: '' | JournalGroup; q: string; before?: string };

const PAGE = 100;
const PER_SOURCE = 400; // borne par source et par page : la lecture reste légère

/**
 * Journal d'activité (A-46, CDC § 8.12) : assemblé à partir des historiques en ajout seulement (commandes, argent, stock)
 * et de `activity_log` pour le reste (décision du 21/11). Rien n'est recopié ; tout est filtré et paginé côté serveur.
 */
export async function loadJournal(m: Membership, userId: string, f: JournalFilters) {
  const agencyId = m.agency.id;
  const days = f.period === 'today' ? 1 : f.period === 'week' ? 7 : 30;
  const start = new Date(Date.now() - days * 86_400_000);
  const before = f.before && !Number.isNaN(Date.parse(f.before)) ? new Date(f.before) : new Date(Date.now() + 60_000);
  const prefix = m.agency.orderPrefix;
  const num = (n: number | null) => (n === null ? null : formatOrderNumber(prefix, n));
  const want = (g: JournalGroup) => !f.group || f.group === g;

  const entries = await inAgency(agencyId, userId, async (tx: Tx) => {
    const out: JournalEntry[] = [];
    const { orderEvents: ev, orders: o, user, drivers: d, partners: p, reasons: rs } = schema;
    const range = (col: Parameters<typeof gte>[0]) => and(gte(col, start), lt(col, before));

    if (want('orders')) {
      const rows = await tx
        .select({ id: ev.id, at: ev.occurredAt, actorId: ev.actorId, actorType: ev.actorType, actor: user.name, kind: ev.kind, from: ev.fromStatus, to: ev.toStatus, text: ev.text, number: o.number, amount: o.amountToCollect, origin: o.origin, reason: rs.label, reasonKey: rs.defaultKey })
        .from(ev)
        .innerJoin(o, eq(o.id, ev.orderId))
        .leftJoin(user, and(eq(ev.actorType, 'member'), eq(user.id, ev.actorId)))
        .leftJoin(rs, eq(rs.id, ev.reasonId))
        .where(and(eq(ev.agencyId, agencyId), range(ev.occurredAt)))
        .orderBy(desc(ev.occurredAt))
        .limit(PER_SOURCE);
      for (const r of rows) {
        const field = r.kind === 'edited' ? ((): string | null => { try { return (JSON.parse(r.text ?? '{}') as { field?: string }).field ?? null; } catch { return null; } })() : null; // texte libre ancien : pas de champ
        out.push({
          id: r.id,
          at: r.at.toISOString(),
          actorId: r.actorType === 'member' ? r.actorId : null,
          actor: r.actor,
          group: 'orders',
          kind: `order.${r.kind}`,
          data: { number: num(r.number), driver: r.kind === 'assigned' || r.kind === 'reassigned' ? r.text : null, amount: r.amount, origin: r.origin, from: r.from, to: r.to, field, reason: r.reason ?? r.reasonKey },
        });
      }
    }

    if (want('money')) {
      const { cashHandovers: h, cashDiscrepancies: x, partnerTransfers: t, statements: st, disputes: ds } = schema;
      for (const r of await tx
        .select({ id: h.id, at: h.createdAt, actorId: h.createdBy, actor: user.name, amount: h.amount, driver: d.name })
        .from(h)
        .innerJoin(d, eq(d.id, h.driverId))
        .leftJoin(user, eq(user.id, h.createdBy))
        .where(and(eq(h.agencyId, agencyId), range(h.createdAt)))
        .orderBy(desc(h.createdAt))
        .limit(PER_SOURCE))
        out.push({ id: r.id, at: r.at.toISOString(), actorId: r.actorId, actor: r.actor, group: 'money', kind: r.amount < 0 ? 'cash.handover_reversed' : 'cash.handover', data: { driver: r.driver, amount: Math.abs(r.amount) } });
      for (const r of await tx
        .select({ id: x.id, at: x.createdAt, decidedAt: x.decidedAt, actorId: x.createdBy, decidedBy: x.decidedBy, amount: x.amount, decision: x.decision, driver: d.name })
        .from(x)
        .innerJoin(d, eq(d.id, x.driverId))
        .where(and(eq(x.agencyId, agencyId), sql`(${x.createdAt} >= ${start} and ${x.createdAt} < ${before}) or (${x.decidedAt} >= ${start} and ${x.decidedAt} < ${before})`))
        .limit(PER_SOURCE)) {
        if (r.at >= start && r.at < before) out.push({ id: r.id, at: r.at.toISOString(), actorId: r.actorId, actor: null, group: 'money', kind: 'cash.gap', data: { driver: r.driver, amount: r.amount } });
        if (r.decidedAt && r.decidedAt >= start && r.decidedAt < before)
          out.push({ id: `${r.id}-d`, at: r.decidedAt.toISOString(), actorId: r.decidedBy, actor: null, group: 'money', kind: `cash.gap_${r.decision}`, data: { driver: r.driver, amount: r.amount } });
      }
      for (const r of await tx
        .select({ id: t.id, at: t.createdAt, actorId: t.createdBy, actor: user.name, kind: t.kind, amount: t.amount, method: t.method, partner: p.displayName, receipt: t.receiptNumber })
        .from(t)
        .innerJoin(p, eq(p.id, t.partnerId))
        .leftJoin(user, eq(user.id, t.createdBy))
        .where(and(eq(t.agencyId, agencyId), range(t.createdAt)))
        .orderBy(desc(t.createdAt))
        .limit(PER_SOURCE))
        out.push({ id: r.id, at: r.at.toISOString(), actorId: r.actorId, actor: r.actor, group: 'money', kind: r.amount < 0 ? 'transfer.reversed' : `transfer.${r.kind}`, data: { partner: r.partner, amount: Math.abs(r.amount), method: r.method, receipt: r.receipt } });
      for (const r of await tx
        .select({ id: st.id, at: st.sentAt, actorId: st.createdBy, number: st.number, partner: p.displayName })
        .from(st)
        .innerJoin(p, eq(p.id, st.partnerId))
        .where(and(eq(st.agencyId, agencyId), isNotNull(st.sentAt), range(st.sentAt)))
        .limit(PER_SOURCE))
        out.push({ id: r.id, at: r.at!.toISOString(), actorId: r.actorId, actor: null, group: 'money', kind: 'statement.sent', data: { number: r.number, partner: r.partner } });
      for (const r of await tx
        .select({ id: ds.id, at: ds.createdAt, closedAt: ds.closedAt, openedBy: ds.openedBy, closedBy: ds.closedBy, number: o.number, partner: p.displayName })
        .from(ds)
        .innerJoin(o, eq(o.id, ds.orderId))
        .innerJoin(p, eq(p.id, ds.partnerId))
        .where(and(eq(ds.agencyId, agencyId), sql`(${ds.createdAt} >= ${start} and ${ds.createdAt} < ${before}) or (${ds.closedAt} >= ${start} and ${ds.closedAt} < ${before})`))
        .limit(PER_SOURCE)) {
        if (r.at >= start && r.at < before) out.push({ id: r.id, at: r.at.toISOString(), actorId: r.openedBy, actor: null, group: 'money', kind: 'dispute.opened', data: { number: num(r.number), partner: r.partner } });
        if (r.closedAt && r.closedAt >= start && r.closedAt < before) out.push({ id: `${r.id}-c`, at: r.closedAt.toISOString(), actorId: r.closedBy, actor: null, group: 'money', kind: 'dispute.closed', data: { number: num(r.number), partner: r.partner } });
      }
    }

    if (want('stock')) {
      const { goodsReceipts: gr, stockMovements: mv, products: pr } = schema;
      for (const r of await tx
        .select({ id: gr.id, at: gr.createdAt, actorId: gr.createdBy, number: gr.number, partner: p.displayName, total: sql<number>`(select coalesce(sum(${mv.depotDelta}), 0)::int from ${mv} where ${mv.receiptId} = ${gr.id})` })
        .from(gr)
        .innerJoin(p, eq(p.id, gr.partnerId))
        .where(and(eq(gr.agencyId, agencyId), range(gr.createdAt)))
        .limit(PER_SOURCE))
        out.push({ id: r.id, at: r.at.toISOString(), actorId: r.actorId, actor: null, group: 'stock', kind: 'stock.receipt', data: { number: r.number, partner: r.partner, total: r.total } });
      for (const r of await tx
        .select({ id: mv.id, at: mv.createdAt, actorId: mv.createdBy, kind: mv.kind, qty: mv.depotDelta, product: pr.name, partner: p.displayName, reason: mv.reason })
        .from(mv)
        .innerJoin(pr, eq(pr.id, mv.productId))
        .innerJoin(p, eq(p.id, pr.partnerId))
        .where(and(eq(mv.agencyId, agencyId), inArray(mv.kind, ['restitution', 'loss', 'adjustment']), range(mv.createdAt)))
        .limit(PER_SOURCE))
        out.push({ id: r.id, at: r.at.toISOString(), actorId: r.actorId, actor: null, group: 'stock', kind: `stock.${r.kind}`, data: { product: r.product, partner: r.partner, qty: r.qty, reason: r.reason } });
    }

    if (want('team')) {
      const a = schema.activityLog;
      for (const r of await tx
        .select({ id: a.id, at: a.createdAt, actorId: a.actorId, kind: a.kind, data: a.data })
        .from(a)
        .where(and(eq(a.agencyId, agencyId), range(a.createdAt)))
        .orderBy(desc(a.createdAt))
        .limit(PER_SOURCE))
        out.push({ id: r.id, at: r.at.toISOString(), actorId: r.actorId, actor: null, group: 'team', kind: r.kind, data: r.data as JournalEntry['data'] });
    }
    return out;
  });

  // Noms des auteurs et des personnes citées par identifiant (membres, livreurs).
  const ids = new Set<string>();
  for (const e of entries) {
    if (e.actorId && !e.actor) ids.add(e.actorId);
    for (const k of ['userId', 'driverId', 'memberId'] as const) if (typeof e.data[k] === 'string') ids.add(e.data[k] as string);
  }
  const names = await inAgency(agencyId, userId, async (tx) => {
    const list = [...ids];
    if (!list.length) return new Map<string, string>();
    const users = await tx.select({ id: schema.user.id, name: schema.user.name }).from(schema.user).where(inArray(schema.user.id, list));
    const members = await tx.select({ id: schema.members.id, name: schema.user.name }).from(schema.members).innerJoin(schema.user, eq(schema.user.id, schema.members.userId)).where(inArray(schema.members.id, list));
    const drivers = await tx.select({ id: schema.drivers.id, name: schema.drivers.name }).from(schema.drivers).where(inArray(schema.drivers.id, list));
    return new Map([...users, ...members, ...drivers].map((x) => [x.id, x.name]));
  });
  for (const e of entries) {
    if (!e.actor && e.actorId) e.actor = names.get(e.actorId) ?? null;
    for (const k of ['userId', 'driverId', 'memberId'] as const) if (typeof e.data[k] === 'string') e.data.person = names.get(e.data[k] as string) ?? (e.data.name as string | null) ?? null;
  }

  const needle = normalizePlace(f.q.trim());
  const filtered = entries
    .filter((e) => !f.actor || e.actorId === f.actor)
    .filter((e) => !needle || normalizePlace(`${e.actor ?? ''} ${Object.values(e.data).join(' ')}`).includes(needle))
    .sort((a, b) => b.at.localeCompare(a.at));
  const page = filtered.slice(0, PAGE);
  // Auteurs proposés dans le filtre : les membres de l'agence.
  const actors = await inAgency(agencyId, userId, (tx) =>
    tx.select({ id: schema.user.id, name: schema.user.name }).from(schema.members).innerJoin(schema.user, eq(schema.user.id, schema.members.userId)).where(eq(schema.members.agencyId, agencyId)),
  );
  return {
    entries: page,
    nextBefore: filtered.length > PAGE ? page.at(-1)!.at : null,
    actors,
    currency: m.agency.currencyCode,
    decimals: await currencyDecimals(m.agency.currencyCode),
    timezone: m.agency.timezone,
  };
}

export type JournalData = Awaited<ReturnType<typeof loadJournal>>;
