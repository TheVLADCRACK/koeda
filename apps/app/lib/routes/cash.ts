import { parseAmount, uuidv7, formatMoney } from '@koeda/core';
import { schema } from '@koeda/db';
import { and, eq, inArray, isNotNull, isNull, or } from 'drizzle-orm';
import { membersWith, notify } from '../notify';
import { nextNumber } from './money';
import { Hono } from 'hono';
import { z } from 'zod';
import { fail, isUniqueViolation, parseBody, requirePermission, type ApiEnv } from '../http';
import { inAgency } from '../membership';
import { currencyDecimals } from '../network-data';
import { notifyAgency } from '../realtime';
import { stockOnReturned } from '../stock-moves';

/** Caisse des livreurs (CDC § 8.6) : versements, écarts, colis rendus. Écritures en ajout seulement. */
export const cash = new Hono<ApiEnv>();

const handoverSchema = z.object({
  driverId: z.uuid(),
  amount: z.string().max(24).optional(),
  reverses: z.uuid().optional(), // écriture inverse d'un versement erroné
  clientRequestId: z.uuid(),
});

cash.post('/handovers', async (c) => {
  const b = await parseBody(c, handoverSchema);
  if ('error' in b) return b.error;
  const r = await requirePermission(c, 'cash.deposit');
  if ('error' in r) return r.error;
  const d = b.data;
  const agencyId = r.m.agency.id;
  const userId = r.session.user.id;
  const amount = d.reverses ? null : parseAmount(d.amount ?? '', await currencyDecimals(r.m.agency.currencyCode));
  if (!d.reverses && (amount === null || amount <= 0)) return fail(c, 400, 'invalid_body', 'Montant invalide.', { field: 'amount' });
  const { drivers: dr, cashHandovers: h } = schema;
  const run = () =>
    inAgency(agencyId, userId, async (tx) => {
      const [replay] = await tx.select({ id: h.id }).from(h).where(and(eq(h.agencyId, agencyId), eq(h.clientRequestId, d.clientRequestId)));
      if (replay) return 'ok' as const;
      const [driver] = await tx.select({ id: dr.id }).from(dr).where(and(eq(dr.id, d.driverId), eq(dr.agencyId, agencyId)));
      if (!driver) return 'not_found' as const;
      let value = amount!;
      if (d.reverses) {
        const [orig] = await tx.select({ amount: h.amount }).from(h).where(and(eq(h.id, d.reverses), eq(h.agencyId, agencyId), eq(h.driverId, d.driverId))).for('update');
        if (!orig || orig.amount <= 0) return 'not_found' as const;
        const [already] = await tx.select({ id: h.id }).from(h).where(and(eq(h.agencyId, agencyId), eq(h.reverses, d.reverses)));
        if (already) return 'already' as const;
        value = -orig.amount;
      }
      await tx.insert(h).values({ id: uuidv7(), agencyId, driverId: d.driverId, amount: value, reverses: d.reverses ?? null, number: await nextNumber(tx, agencyId, 'handover'), clientRequestId: d.clientRequestId, createdBy: userId });
      await notifyAgency(tx, agencyId, { kind: 'money', event: 'handover', actor: userId });
      return 'ok' as const;
    });
  // Deux envois simultanés du même versement : le second retrouve le premier.
  const result = await run().catch((error: unknown) => (isUniqueViolation(error) ? run() : Promise.reject(error)));
  if (result === 'not_found') return fail(c, 404, 'not_found', 'Livreur ou versement introuvable.');
  if (result === 'already') return fail(c, 409, 'already_reversed', 'Ce versement est déjà annulé.');
  return c.json({ status: 'ok' }, 201);
});

const discrepancySchema = z.object({ driverId: z.uuid(), amount: z.string().max(24), reason: z.string().trim().min(3).max(200) });

cash.post('/discrepancies', async (c) => {
  const b = await parseBody(c, discrepancySchema);
  if ('error' in b) return b.error;
  const r = await requirePermission(c, 'cash.deposit');
  if ('error' in r) return r.error;
  const amount = parseAmount(b.data.amount, await currencyDecimals(r.m.agency.currencyCode));
  if (amount === null || amount <= 0) return fail(c, 400, 'invalid_body', 'Montant invalide.', { field: 'amount' });
  const agencyId = r.m.agency.id;
  const userId = r.session.user.id;
  const ok = await inAgency(agencyId, userId, async (tx) => {
    const [driver] = await tx.select({ id: schema.drivers.id }).from(schema.drivers).where(and(eq(schema.drivers.id, b.data.driverId), eq(schema.drivers.agencyId, agencyId)));
    if (!driver) return false;
    await tx.insert(schema.cashDiscrepancies).values({ id: uuidv7(), agencyId, driverId: b.data.driverId, amount, reason: b.data.reason, createdBy: userId });
    const [d] = await tx.select({ name: schema.drivers.name }).from(schema.drivers).where(eq(schema.drivers.id, b.data.driverId));
    const to = (await membersWith(tx, agencyId, 'cash.gap')).filter((u) => u !== userId);
    await notify(tx, agencyId, to, 'cash_gap', { driver: d?.name ?? '', amount: formatMoney(-amount, r.m.agency.currencyCode, await currencyDecimals(r.m.agency.currencyCode), 'fr') }, `/cash/${b.data.driverId}`);
    await notifyAgency(tx, agencyId, { kind: 'money', event: 'discrepancy', actor: userId });
    return true;
  });
  return ok ? c.json({ status: 'ok' }, 201) : fail(c, 404, 'not_found', 'Livreur introuvable.');
});

/** Le propriétaire (droit « Valider un écart ») décide une seule fois : à récupérer plus tard, ou perte. */
cash.post('/discrepancies/:id/decide', async (c) => {
  const id = z.uuid().safeParse(c.req.param('id'));
  const b = await parseBody(c, z.object({ decision: z.enum(['carry_over', 'loss']) }));
  if ('error' in b) return b.error;
  if (!id.success) return fail(c, 404, 'not_found', 'Écart introuvable.');
  const r = await requirePermission(c, 'cash.gap');
  if ('error' in r) return r.error;
  const x = schema.cashDiscrepancies;
  const agencyId = r.m.agency.id;
  const done = await inAgency(agencyId, r.session.user.id, async (tx) => {
    const rows = await tx
      .update(x)
      .set({ decision: b.data.decision, decidedBy: r.session.user.id, decidedAt: new Date() })
      .where(and(eq(x.id, id.data), eq(x.agencyId, agencyId), isNull(x.decision)))
      .returning({ id: x.id });
    if (rows.length) await notifyAgency(tx, agencyId, { kind: 'money', event: 'decision', actor: r.session.user.id });
    return rows.length > 0;
  });
  return done ? c.json({ status: 'ok' }) : fail(c, 409, 'already_decided', 'Décision déjà prise.');
});

/** Colis rapportés au dépôt : cochés un par un, une seule fois chacun. */
cash.post('/returns', async (c) => {
  const b = await parseBody(c, z.object({ orderIds: z.array(z.uuid()).min(1).max(100) }));
  if ('error' in b) return b.error;
  const r = await requirePermission(c, 'cash.deposit');
  if ('error' in r) return r.error;
  const o = schema.orders;
  const agencyId = r.m.agency.id;
  const userId = r.session.user.id;
  await inAgency(agencyId, userId, async (tx) => {
    const rows = await tx
      .select({ id: o.id, driverId: o.driverId, type: o.type })
      .from(o)
      .where(and(eq(o.agencyId, agencyId), inArray(o.id, b.data.orderIds), or(eq(o.status, 'failed'), and(eq(o.status, 'cancelled'), isNotNull(o.launchedAt)))));
    if (!rows.length) return;
    const inserted = await tx
      .insert(schema.parcelReturns)
      .values(rows.map((x) => ({ id: uuidv7(), agencyId, orderId: x.id, driverId: x.driverId, createdBy: userId })))
      .onConflictDoNothing()
      .returning({ orderId: schema.parcelReturns.orderId });
    // Seulement les colis réellement cochés maintenant : un double clic ne remet pas l'article deux fois en dépôt.
    const fresh = new Set(inserted.map((x) => x.orderId));
    await stockOnReturned({ tx, agencyId, userId }, rows.filter((x) => fresh.has(x.id)));
    await notifyAgency(tx, agencyId, { kind: 'money', event: 'parcels', actor: userId });
  });
  return c.json({ status: 'ok' });
});
