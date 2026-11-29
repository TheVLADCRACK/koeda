import { parseAmount, uuidv7 } from '@koeda/core';
import { schema, type Tx } from '@koeda/db';
import { and, desc, eq, isNull, sql } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import { fail, isUniqueViolation, parseBody, requirePermission, type ApiEnv } from '../http';
import { inAgency } from '../membership';
import { currencyDecimals } from '../network-data';
import { notifyAgency } from '../realtime';
import { loadStatements } from '../statements-data';

/** Relevés, reversements, paiements reçus et contestations (CDC § 8.7). */
export const money = new Hono<ApiEnv>();

/** Prochain numéro de relevé ou de reçu de l'agence, sans trou (verrou de ligne dans la transaction). */
export async function nextNumber(tx: Tx, agencyId: string, kind: 'statement' | 'receipt' | 'handover') {
  const c = schema.moneyCounters;
  const [row] = await tx
    .insert(c)
    .values({ agencyId, [kind]: 1 })
    .onConflictDoUpdate({ target: c.agencyId, set: { [kind]: sql`${c[kind]} + 1` } })
    .returning({ n: c[kind] });
  return row!.n;
}

/**
 * Relevé envoyé (partagé, téléchargé ou imprimé) : on garde seulement son numéro, son jour et ses totaux ;
 * un nouvel envoi le même jour garde le numéro et met les totaux à jour.
 */
money.post('/statements', async (c) => {
  const b = await parseBody(c, z.object({ partnerId: z.uuid(), day: z.iso.date() }));
  if ('error' in b) return b.error;
  const r = await requirePermission(c, 'payouts.view');
  if ('error' in r) return r.error;
  const data = await loadStatements(r.m, r.session.user.id, b.data.day, b.data.partnerId);
  const s = data.selected;
  if (!s || data.day !== b.data.day) return fail(c, 404, 'not_found', 'Aucun relevé pour ce partenaire ce jour-là.');
  const st = schema.statements;
  const agencyId = r.m.agency.id;
  const totals = { collected: s.collected, fees: s.fees, net: s.net, balance: s.balance, sentAt: new Date() };
  const save = () =>
    inAgency(agencyId, r.session.user.id, async (tx) => {
      const [existing] = await tx.select({ id: st.id, number: st.number }).from(st).where(and(eq(st.agencyId, agencyId), eq(st.partnerId, s.partnerId), eq(st.day, data.day))).for('update');
      if (existing) {
        await tx.update(st).set(totals).where(eq(st.id, existing.id));
        return existing.number;
      }
      const number = await nextNumber(tx, agencyId, 'statement');
      await tx.insert(st).values({ id: uuidv7(), agencyId, partnerId: s.partnerId, number, day: data.day, ...totals, createdBy: r.session.user.id });
      await notifyAgency(tx, agencyId, { kind: 'money', event: 'statement', actor: r.session.user.id });
      return number;
    });
  const number = await save().catch((error: unknown) => (isUniqueViolation(error) ? save() : Promise.reject(error)));
  return c.json({ status: 'ok', number, sentAt: totals.sentAt.toISOString() });
});

const transferSchema = z.object({
  partnerId: z.uuid(),
  kind: z.enum(['payout', 'payment']),
  amount: z.string().max(24).optional(),
  method: z.string().trim().min(1).max(40), // code opérateur, « cash » ou « other »
  payoutNumber: z.string().max(32).optional(),
  holderName: z.string().max(80).optional(),
  reference: z.string().trim().max(80).optional(),
  reverses: z.uuid().optional(),
  clientRequestId: z.uuid(),
});

/**
 * Reversement au partenaire (payé à la main hors de Koeda, puis enregistré) ou paiement reçu d'un partenaire débiteur.
 * Reçu numéroté ; une erreur s'annule par une écriture inverse. Rejouable sans double effet.
 */
money.post('/transfers', async (c) => {
  const b = await parseBody(c, transferSchema);
  if ('error' in b) return b.error;
  const r = await requirePermission(c, 'payouts.record');
  if ('error' in r) return r.error;
  const d = b.data;
  const amount = d.reverses ? null : parseAmount(d.amount ?? '', await currencyDecimals(r.m.agency.currencyCode));
  if (!d.reverses && (amount === null || amount <= 0)) return fail(c, 400, 'invalid_body', 'Montant invalide.', { field: 'amount' });
  const { partners: p, partnerTransfers: t, statements: st } = schema;
  const agencyId = r.m.agency.id;
  const userId = r.session.user.id;
  const save = () =>
    inAgency(agencyId, userId, async (tx) => {
      const [replay] = await tx.select({ id: t.id }).from(t).where(and(eq(t.agencyId, agencyId), eq(t.clientRequestId, d.clientRequestId)));
      if (replay) return { id: replay.id };
      const [partner] = await tx.select({ id: p.id }).from(p).where(and(eq(p.id, d.partnerId), eq(p.agencyId, agencyId)));
      if (!partner) return 'not_found' as const;
      let value = amount!;
      let kind = d.kind;
      if (d.reverses) {
        const [orig] = await tx.select({ amount: t.amount, kind: t.kind }).from(t).where(and(eq(t.id, d.reverses), eq(t.agencyId, agencyId), eq(t.partnerId, d.partnerId)));
        if (!orig || orig.amount <= 0) return 'not_found' as const;
        const [already] = await tx.select({ id: t.id }).from(t).where(and(eq(t.agencyId, agencyId), eq(t.reverses, d.reverses)));
        if (already) return 'already' as const;
        value = -orig.amount;
        kind = orig.kind as typeof kind;
      }
      const [statement] = await tx.select({ number: st.number }).from(st).where(and(eq(st.agencyId, agencyId), eq(st.partnerId, d.partnerId))).orderBy(desc(st.day)).limit(1);
      const id = uuidv7();
      await tx.insert(t).values({
        id,
        agencyId,
        partnerId: d.partnerId,
        kind,
        amount: value,
        method: d.method,
        payoutNumber: d.payoutNumber || null,
        holderName: d.holderName || null,
        reference: d.reference || null,
        receiptNumber: await nextNumber(tx, agencyId, 'receipt'),
        statementNumber: statement?.number ?? null,
        reverses: d.reverses ?? null,
        clientRequestId: d.clientRequestId,
        createdBy: userId,
      });
      await notifyAgency(tx, agencyId, { kind: 'money', event: kind, actor: userId });
      return { id };
    });
  const result = await save().catch((error: unknown) => (isUniqueViolation(error) ? save() : Promise.reject(error)));
  if (result === 'not_found') return fail(c, 404, 'not_found', 'Partenaire ou reçu introuvable.');
  if (result === 'already') return fail(c, 409, 'already_reversed', 'Ce reçu est déjà annulé.');
  return c.json({ status: 'ok', id: result.id }, 201);
});

/** Contestation d'une ligne (CDC § 8.7.5) : ouverte sur une commande terminée, close avec une réponse. */
money.post('/disputes', async (c) => {
  const b = await parseBody(c, z.object({ orderId: z.uuid(), claim: z.string().trim().min(3).max(500) }));
  if ('error' in b) return b.error;
  const r = await requirePermission(c, 'payouts.dispute');
  if ('error' in r) return r.error;
  const o = schema.orders;
  const agencyId = r.m.agency.id;
  const ok = await inAgency(agencyId, r.session.user.id, async (tx) => {
    const [order] = await tx.select({ partnerId: o.partnerId }).from(o).where(and(eq(o.id, b.data.orderId), eq(o.agencyId, agencyId)));
    if (!order) return false;
    await tx.insert(schema.disputes).values({ id: uuidv7(), agencyId, orderId: b.data.orderId, partnerId: order.partnerId, claim: b.data.claim, openedBy: r.session.user.id });
    await notifyAgency(tx, agencyId, { kind: 'money', event: 'dispute', actor: r.session.user.id });
    return true;
  });
  return ok ? c.json({ status: 'ok' }, 201) : fail(c, 404, 'not_found', 'Commande introuvable.');
});

money.post('/disputes/:id/close', async (c) => {
  const id = z.uuid().safeParse(c.req.param('id'));
  const b = await parseBody(c, z.object({ response: z.string().trim().min(3).max(500) }));
  if ('error' in b) return b.error;
  if (!id.success) return fail(c, 404, 'not_found', 'Contestation introuvable.');
  const r = await requirePermission(c, 'payouts.dispute');
  if ('error' in r) return r.error;
  const d = schema.disputes;
  const agencyId = r.m.agency.id;
  const rows = await inAgency(agencyId, r.session.user.id, async (tx) => {
    const done = await tx
      .update(d)
      .set({ response: b.data.response, closedBy: r.session.user.id, closedAt: new Date() })
      .where(and(eq(d.id, id.data), eq(d.agencyId, agencyId), isNull(d.closedAt)))
      .returning({ id: d.id });
    if (done.length) await notifyAgency(tx, agencyId, { kind: 'money', event: 'dispute', actor: r.session.user.id });
    return done;
  });
  return rows.length ? c.json({ status: 'ok' }) : fail(c, 409, 'already_closed', 'Contestation déjà close.');
});
