import { formatOrderNumber, uuidv7 } from '@koeda/core';
import { schema } from '@koeda/db';
import { and, asc, count, eq, inArray, isNull } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import { fail, parseBody, requirePermission, type ApiEnv } from '../http';
import { inAgency } from '../membership';

export const reminders = new Hono<ApiEnv>();

const MAX_ACTIVE = 50; // par utilisateur : évite l'accumulation, largement au-delà d'une journée de travail

/** Rappels à venir ou échus de l'utilisateur, sur des commandes encore en attente (CDC § 8.3.8). */
reminders.get('/', async (c) => {
  const r = await requirePermission(c, 'orders.view');
  if ('error' in r) return r.error;
  const { reminders: rm, orders: o, partners: p } = schema;
  const rows = await inAgency(r.m.agency.id, r.session.user.id, (tx) =>
    tx
      .select({ id: rm.id, orderId: rm.orderId, dueAt: rm.dueAt, number: o.number, partner: p.displayName })
      .from(rm)
      .innerJoin(o, eq(o.id, rm.orderId))
      .innerJoin(p, eq(p.id, o.partnerId))
      // Une commande lancée ou terminée n'a plus besoin de rappel : il s'éteint de lui-même.
      .where(and(eq(rm.userId, r.session.user.id), isNull(rm.doneAt), eq(o.status, 'pending')))
      .orderBy(asc(rm.dueAt)),
  );
  return c.json({ reminders: rows.map((x) => ({ ...x, number: formatOrderNumber(r.m.agency.orderPrefix, x.number), dueAt: x.dueAt.toISOString() })) });
});

const createSchema = z.object({ orderId: z.uuid(), dueAt: z.iso.datetime({ offset: true }) });

reminders.post('/', async (c) => {
  const b = await parseBody(c, createSchema);
  if ('error' in b) return b.error;
  const r = await requirePermission(c, 'orders.view');
  if ('error' in r) return r.error;
  const due = new Date(b.data.dueAt);
  const ahead = due.getTime() - Date.now();
  if (ahead < 60_000 || ahead > 24 * 3_600_000) return fail(c, 400, 'invalid_body', 'Choisissez une heure dans les prochaines 24 heures.', { field: 'dueAt' });
  const { reminders: rm, orders: o } = schema;
  const agencyId = r.m.agency.id;
  const userId = r.session.user.id;
  const result = await inAgency(agencyId, userId, async (tx) => {
    const [order] = await tx.select({ status: o.status }).from(o).where(and(eq(o.id, b.data.orderId), eq(o.agencyId, agencyId)));
    if (!order) return 'not_found' as const;
    if (order.status !== 'pending') return 'transition' as const;
    const [active] = await tx.select({ n: count() }).from(rm).where(and(eq(rm.userId, userId), isNull(rm.doneAt)));
    if ((active?.n ?? 0) >= MAX_ACTIVE) return 'too_many' as const;
    const id = uuidv7();
    await tx.insert(rm).values({ id, agencyId, orderId: b.data.orderId, userId, dueAt: due });
    return id;
  });
  if (result === 'not_found') return fail(c, 404, 'not_found', 'Commande introuvable.');
  if (result === 'transition') return fail(c, 409, 'invalid_transition', 'Rappel possible seulement sur une commande en attente.');
  if (result === 'too_many') return fail(c, 429, 'too_many', 'Trop de rappels en cours.');
  return c.json({ status: 'ok', id: result }, 201);
});

const idsSchema = z.object({ ids: z.array(z.uuid()).min(1).max(MAX_ACTIVE), done: z.boolean() });

/** `done: true` marque faits ; `done: false` annule (supprime). La RLS limite aux rappels de l'utilisateur. */
reminders.post('/close', async (c) => {
  const b = await parseBody(c, idsSchema);
  if ('error' in b) return b.error;
  const r = await requirePermission(c, 'orders.view');
  if ('error' in r) return r.error;
  const rm = schema.reminders;
  const userId = r.session.user.id;
  await inAgency(r.m.agency.id, userId, (tx) => {
    const where = and(inArray(rm.id, b.data.ids), eq(rm.userId, userId));
    return b.data.done ? tx.update(rm).set({ doneAt: new Date() }).where(and(where, isNull(rm.doneAt))) : tx.delete(rm).where(where);
  });
  return c.json({ status: 'ok' });
});
