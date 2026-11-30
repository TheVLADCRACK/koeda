import { ACTION_PERMISSION, can, checkPhone, formatOrderNumber, isUnusualAmount, localHour, parseAmount, remainingSlots, transition, uuidv7 } from '@koeda/core';
import { schema } from '@koeda/db';
import { and, desc, eq, gt, inArray, isNotNull, ne, sql } from 'drizzle-orm';
import { Hono, type Context } from 'hono';
import { streamSSE } from 'hono/streaming';
import { z } from 'zod';
import { fail, isUniqueViolation, parseBody, requirePermission, type ApiEnv } from '../http';
import { flagOf } from '../customers-data';
import { inAgency, type Agency } from '../membership';
import { notifyAgency, subscribe } from '../realtime';
import { checkStockItems, stockOnTransition, type StockCheck } from '../stock-moves';
import { currencyDecimals } from '../network-data';
import { membersWith, notify, notifyPartnerClosed, pushTo } from '../notify';

export const orders = new Hono<ApiEnv>();

const money = z.string().max(24);
const fieldsSchema = z.object({
  partnerId: z.uuid(),
  type: z.enum(['delivery', 'shipment', 'return']),
  items: z.array(z.object({ label: z.string().trim().min(1).max(120), quantity: z.number().int().min(1).max(999), productId: z.uuid().nullable().optional() })).min(1).max(20),
  amountToCollect: money,
  fee: money,
  shipmentCost: money.optional(),
  deliveryHour: z.number().int().min(0).max(23).nullable(),
  place: z.string().trim().min(1).max(120),
  customerPhone: z.string().max(32),
  note: z.string().trim().max(500).optional(),
  confirmUnusual: z.boolean().optional(),
  confirmFlagged: z.boolean().optional(),
});
const createSchema = fieldsSchema.extend({
  clientRequestId: z.uuid(),
  driverId: z.uuid().nullable(),
  launch: z.boolean(),
  origin: z.enum(['paste', 'form']),
  confirmDuplicate: z.boolean().optional(),
  relaunchOf: z.uuid().optional(), // duplication d'une commande reportée : l'originale quitte « Reportées »
});

/** Client en liste noire (CDC § 8.3.1) : avertissement avec l'historique, à confirmer ; jamais bloquant. */
async function flaggedError(c: Context<ApiEnv>, agencyId: string, userId: string, phone: string, confirmed?: boolean) {
  if (confirmed) return null;
  const flag = await flagOf(agencyId, userId, phone);
  return flag ? fail(c, 409, 'flagged', 'Client signalé.', { field: 'customerPhone', flag }) : null;
}

/** Stock : produit hors catalogue, ou quantité disponible insuffisante (commande bloquée, quantité affichée). */
function stockError(c: Context<ApiEnv>, s: Extract<StockCheck, { ok: false }>) {
  return s.code === 'stock_product'
    ? fail(c, 400, 'stock_product', 'Choisissez un produit du catalogue.', { field: `items.${s.index}` })
    : fail(c, 409, 'stock', 'Stock insuffisant.', { field: `items.${s.index}`, available: s.available });
}

/** Contrôles communs à la création et à la modification ; montants convertis en unités mineures. */
async function validateFields(c: Context<ApiEnv>, d: z.infer<typeof fieldsSchema>, agency: Agency, currentHour?: number | null) {
  const decimals = await currencyDecimals(agency.currencyCode);
  const amount = d.type === 'shipment' ? 0 : parseAmount(d.amountToCollect, decimals);
  const fee = parseAmount(d.fee, decimals);
  const shipmentCost = d.type === 'shipment' && d.shipmentCost?.trim() ? parseAmount(d.shipmentCost, decimals) : null;
  if (amount === null) return { error: fail(c, 400, 'invalid_body', 'Montant à collecter manquant.', { field: 'amountToCollect' }) };
  if (fee === null) return { error: fail(c, 400, 'invalid_body', 'Frais de livraison manquants.', { field: 'fee' }) };
  if (isUnusualAmount(amount, decimals) && !d.confirmUnusual) {
    return { error: fail(c, 409, 'unusual_amount', 'Montant inhabituel à confirmer.', { field: 'amountToCollect' }) };
  }
  const phone = checkPhone(d.customerPhone, agency.countryCode);
  if (!phone.ok) return { error: fail(c, 400, 'invalid_phone', 'Numéro du client invalide.', { field: 'customerPhone', reason: phone.reason }) };
  // Une heure déjà enregistrée reste acceptée à la modification, même passée.
  if (d.deliveryHour !== null && d.deliveryHour !== currentHour && !remainingSlots(localHour(new Date(), agency.timezone)).includes(d.deliveryHour)) {
    return { error: fail(c, 400, 'invalid_body', 'Ce créneau n’est plus disponible aujourd’hui.', { field: 'deliveryHour' }) };
  }
  return { amount, fee, shipmentCost, phone, decimals };
}

/**
 * Créer une commande (A-15). « Créer et lancer » exige un livreur et la permission de lancer.
 * Rejouable : une même `clientRequestId` ne crée jamais deux commandes.
 */
orders.post('/orders', async (c) => {
  const b = await parseBody(c, createSchema);
  if ('error' in b) return b.error;
  const r = await requirePermission(c, 'orders.create');
  if ('error' in r) return r.error;
  const d = b.data;
  if (d.driverId && !can(r.actor, 'orders.assign')) return fail(c, 403, 'forbidden', 'Permission manquante : affecter un livreur.');
  if (d.launch && (!d.driverId || !can(r.actor, 'orders.launch'))) {
    return fail(c, d.driverId ? 403 : 400, d.driverId ? 'forbidden' : 'driver_required', 'Choisissez un livreur pour lancer.', { field: 'driverId' });
  }

  const v = await validateFields(c, d, r.m.agency);
  if ('error' in v) return v.error;
  const { amount, fee, shipmentCost, phone } = v;
  const flagged = await flaggedError(c, r.m.agency.id, r.session.user.id, phone.e164, d.confirmFlagged);
  if (flagged) return flagged;

  const { orders: o, partners: p, drivers: dr, orderItems, orderEvents, orderCounters } = schema;
  const agencyId = r.m.agency.id;
  const userId = r.session.user.id;
  const create = () => inAgency(agencyId, userId, async (tx) => {
    const [existing] = await tx
      .select({ id: o.id, number: o.number })
      .from(o)
      .where(and(eq(o.agencyId, agencyId), eq(o.clientRequestId, d.clientRequestId)));
    if (existing) return { replay: existing };

    const [partner] = await tx.select({ id: p.id, name: p.displayName }).from(p).where(and(eq(p.id, d.partnerId), eq(p.agencyId, agencyId), eq(p.status, 'active')));
    if (!partner) return { error: 'partner' as const };
    const stock = await checkStockItems(tx, agencyId, d.partnerId, d.type, d.items);
    if (!stock.ok) return { stock };
    if (d.driverId) {
      const [driver] = await tx
        .select({ id: dr.id })
        .from(dr)
        .where(and(eq(dr.id, d.driverId), eq(dr.agencyId, agencyId), inArray(dr.status, ['pending', 'active'])));
      if (!driver) return { error: 'driver' as const };
    }
    // Doublon probable : même téléphone, même partenaire, même montant en 24 h (CDC § 8.3.1).
    if (!d.confirmDuplicate) {
      const [dup] = await tx
        .select({ number: o.number })
        .from(o)
        .where(
          and(
            eq(o.agencyId, agencyId),
            eq(o.partnerId, d.partnerId),
            eq(o.customerPhone, phone.e164),
            eq(o.amountToCollect, amount),
            ne(o.status, 'cancelled'),
            gt(o.createdAt, sql`now() - interval '24 hours'`),
          ),
        )
        .limit(1);
      if (dup) return { duplicate: dup.number };
    }

    const [counter] = await tx
      .insert(orderCounters)
      .values({ agencyId, last: 1 })
      .onConflictDoUpdate({ target: orderCounters.agencyId, set: { last: sql`${orderCounters.last} + 1` } })
      .returning({ last: orderCounters.last });
    const id = uuidv7();
    const now = new Date();
    const status = d.launch ? 'in_progress' : 'pending';
    await tx.insert(o).values({
      id,
      agencyId,
      number: counter!.last,
      partnerId: d.partnerId,
      type: d.type,
      status,
      driverId: d.driverId,
      amountToCollect: amount,
      fee,
      shipmentCost,
      deliveryHour: d.deliveryHour,
      place: d.place,
      customerPhone: phone.e164,
      note: d.note || null,
      origin: d.origin,
      clientRequestId: d.clientRequestId,
      createdBy: userId,
      launchedAt: d.launch ? now : null,
    });
    await tx.insert(orderItems).values(stock.items.map((it, i) => ({ id: uuidv7(), agencyId, orderId: id, label: it.label, quantity: it.quantity, productId: it.productId, position: i })));
    const actor = { agencyId, orderId: id, actorType: 'member', actorId: userId, occurredAt: now };
    await tx.insert(orderEvents).values([
      { id: uuidv7(), ...actor, kind: 'created', toStatus: 'pending' },
      ...(d.launch ? [{ id: uuidv7(), ...actor, kind: 'launched', fromStatus: 'pending', toStatus: 'in_progress' }] : []),
    ]);
    // « Créer et lancer » : même sortie de stock qu'un lancement depuis le pipeline (CDC § 8.8.3).
    if (d.launch) await stockOnTransition({ tx, agencyId, userId }, { id, type: d.type, driverId: d.driverId }, 'pending', 'in_progress');
    if (d.relaunchOf) {
      const [source] = await tx.select({ id: o.id }).from(o).where(and(eq(o.id, d.relaunchOf), eq(o.agencyId, agencyId), isNotNull(o.rescheduledText)));
      if (source) await tx.insert(orderEvents).values({ id: uuidv7(), agencyId, orderId: source.id, actorType: 'member', actorId: userId, occurredAt: now, kind: 'relaunched', text: formatOrderNumber(r.m.agency.orderPrefix, counter!.last) });
    }
    await notifyAgency(tx, agencyId, { kind: 'order', id, number: formatOrderNumber(r.m.agency.orderPrefix, counter!.last), status, event: 'created', actor: userId, partner: d.partnerId });
    // Cloche des autres membres qui voient les commandes (l'auteur, lui, voit la confirmation à l'écran).
    const data = { partner: partner.name, number: formatOrderNumber(r.m.agency.orderPrefix, counter!.last), items: stock.items.map((it) => `${it.label} × ${it.quantity}`).join(', ').slice(0, 120), place: d.place };
    const to = (await membersWith(tx, agencyId, 'orders.view')).filter((u) => u !== userId);
    await notify(tx, agencyId, to, 'order_created', data, `/orders?open=${id}`);
    return { created: { id, number: counter!.last }, push: { to, data } };
  });
  // Deux envois simultanés de la même commande : le second retrouve celle du premier.
  const result = await create().catch(async (error: unknown) => {
    if (isUniqueViolation(error)) return create();
    throw error;
  });

  if ('stock' in result) return stockError(c, result.stock!);
  if ('error' in result) {
    return result.error === 'partner'
      ? fail(c, 400, 'invalid_body', 'Partenaire introuvable ou inactif.', { field: 'partnerId' })
      : fail(c, 400, 'invalid_body', 'Livreur introuvable ou suspendu.', { field: 'driverId' });
  }
  if ('duplicate' in result) {
    return fail(c, 409, 'duplicate', 'Doublon probable.', { number: formatOrderNumber(r.m.agency.orderPrefix, result.duplicate!) });
  }
  if ('push' in result && result.push) pushTo(agencyId, userId, result.push.to, 'order_created', result.push.data, `/orders?open=${result.created!.id}`);
  const order = 'replay' in result ? result.replay! : result.created!;
  return c.json({ status: 'ok', id: order.id, number: formatOrderNumber(r.m.agency.orderPrefix, order.number) }, 'replay' in result ? 200 : 201);
});

const actionSchema = z.object({
  ids: z.array(z.uuid()).min(1).max(100),
  action: z.enum(['assign', 'launch', 'deliver', 'fail', 'cancel', 'correct']),
  driverId: z.uuid().optional(),
  launch: z.boolean().optional(), // « Affecter et lancer »
  reasonId: z.uuid().nullable().optional(), // null = « Autre », le texte suffit
  text: z.string().trim().max(500).optional(),
  reschedule: z.string().trim().max(120).optional(), // case « Reporter » : ce que propose le client
  to: z.enum(['delivered', 'failed', 'cancelled']).optional(),
});

/**
 * Changer le statut ou le livreur (CDC § 8.3.3, 8.3.5). Seul « Lancer » accepte plusieurs commandes (lancement groupé).
 * Verrou sur les lignes, contrôle du statut de départ, trace dans l'historique. Rejouer une action déjà faite ne change rien.
 */
orders.post('/orders/actions', async (c) => {
  const b = await parseBody(c, actionSchema);
  if ('error' in b) return b.error;
  const d = b.data;
  const r = await requirePermission(c, ACTION_PERMISSION[d.action]);
  if ('error' in r) return r.error;
  if (d.launch && !can(r.actor, 'orders.launch')) return fail(c, 403, 'forbidden', 'Permission manquante : lancer.');
  if (d.action !== 'launch' && d.ids.length > 1) return fail(c, 400, 'invalid_body', 'Une seule commande à la fois.', { field: 'ids' });
  if (d.action === 'assign' && !d.driverId) return fail(c, 400, 'invalid_body', 'Choisissez un livreur.', { field: 'driverId' });
  const text = d.text ?? '';
  if ((d.action === 'fail' || d.action === 'correct') && text.length < 10) return fail(c, 400, 'invalid_body', '10 caractères minimum.', { field: 'text' });
  if (d.action === 'cancel' && !d.reasonId && text.length < 3) return fail(c, 400, 'invalid_body', 'Motif obligatoire.', { field: 'reasonId' });
  if (d.action === 'correct' && !d.to) return fail(c, 400, 'invalid_body', 'Nouveau statut manquant.', { field: 'to' });

  const { orders: o, drivers: dr, reasons: rs, orderEvents } = schema;
  const agencyId = r.m.agency.id;
  const userId = r.session.user.id;
  const result = await inAgency(agencyId, userId, async (tx) => {
    const rows = await tx
      .select({ id: o.id, status: o.status, driverId: o.driverId, type: o.type, partnerId: o.partnerId })
      .from(o)
      .where(and(eq(o.agencyId, agencyId), inArray(o.id, d.ids)))
      .for('update');
    const ctx = { tx, agencyId, userId };
    if (rows.length !== new Set(d.ids).size) return { error: 'not_found' as const };
    let driverName: string | null = null;
    if (d.driverId) {
      const [driver] = await tx.select({ name: dr.name }).from(dr).where(and(eq(dr.id, d.driverId), eq(dr.agencyId, agencyId), inArray(dr.status, ['pending', 'active'])));
      if (!driver) return { error: 'driver' as const };
      driverName = driver.name;
    }
    if (d.reasonId) {
      const kind = d.action === 'fail' ? 'failure' : 'cancel';
      const [reason] = await tx.select({ id: rs.id }).from(rs).where(and(eq(rs.id, d.reasonId), eq(rs.agencyId, agencyId), eq(rs.kind, kind)));
      if (!reason) return { error: 'reason' as const };
    }
    const now = new Date();
    const events: (typeof orderEvents.$inferInsert)[] = [];
    const ev = (orderId: string, kind: string, fromStatus: string, toStatus: string, extra: Partial<typeof orderEvents.$inferInsert> = {}) =>
      events.push({ id: uuidv7(), agencyId, orderId, kind, fromStatus, toStatus, actorType: 'member', actorId: userId, occurredAt: now, ...extra });

    for (const row of rows) {
      const target = { launch: 'in_progress', deliver: 'delivered', fail: 'failed', cancel: 'cancelled', assign: null, correct: null }[d.action];
      if (target === row.status) continue; // déjà fait : rejouer ne change rien
      if (d.action === 'assign') {
        if (!transition('assign', row.status, { hasDriver: true })) return { error: 'transition' as const };
        let status = row.status;
        if (row.driverId !== d.driverId) {
          await tx.update(o).set({ driverId: d.driverId, updatedAt: now }).where(eq(o.id, row.id));
          ev(row.id, row.status === 'in_progress' ? 'reassigned' : 'assigned', row.status, row.status, { text: driverName });
        }
        if (d.launch && status === 'pending') {
          status = 'in_progress';
          await tx.update(o).set({ status, launchedAt: now, updatedAt: now }).where(eq(o.id, row.id));
          ev(row.id, 'launched', 'pending', status);
          await stockOnTransition(ctx, { id: row.id, type: row.type, driverId: d.driverId! }, 'pending', status);
        }
        continue;
      }
      const to = transition(d.action, row.status, { hasDriver: row.driverId !== null, to: d.to });
      if (!to) return { error: 'transition' as const };
      const closing = d.action === 'deliver' || d.action === 'fail' || d.action === 'cancel';
      const reschedule = (d.action === 'fail' || d.action === 'cancel') && d.reschedule ? d.reschedule : undefined;
      await tx
        .update(o)
        .set({
          status: to,
          updatedAt: now,
          ...(d.action === 'launch' && { launchedAt: now }),
          ...(closing && { closedAt: now }),
          ...(reschedule && { rescheduledText: reschedule }),
        })
        .where(eq(o.id, row.id));
      await stockOnTransition(ctx, row, row.status, to);
      await notifyPartnerClosed(tx, agencyId, row.id, to);
      const kind = { launch: 'launched', deliver: 'delivered', fail: 'failed', cancel: 'cancelled', correct: 'corrected' }[d.action];
      ev(row.id, kind, row.status, to, { reasonId: d.reasonId ?? null, text: text || null });
    }
    if (events.length) await tx.insert(orderEvents).values(events);
    for (const orderId of new Set(events.map((e) => e.orderId))) {
      const last = events.filter((e) => e.orderId === orderId).at(-1)!;
      await notifyAgency(tx, agencyId, { kind: 'order', id: orderId, number: '', status: last.toStatus!, event: last.kind, actor: userId, partner: rows.find((x) => x.id === orderId)?.partnerId ?? null });
    }
    return { ok: true as const };
  });
  if ('error' in result) {
    if (result.error === 'not_found') return fail(c, 404, 'not_found', 'Commande introuvable.');
    if (result.error === 'driver') return fail(c, 400, 'invalid_body', 'Livreur introuvable ou suspendu.', { field: 'driverId' });
    if (result.error === 'reason') return fail(c, 400, 'invalid_body', 'Motif introuvable.', { field: 'reasonId' });
    return fail(c, 409, 'invalid_transition', 'Le statut de la commande a changé. Actualisez la page.');
  }
  return c.json({ status: 'ok' });
});

/** Historique horodaté d'une commande (A-16), du plus récent au plus ancien. */
orders.get('/orders/:id/events', async (c) => {
  const id = z.uuid().safeParse(c.req.param('id'));
  if (!id.success) return fail(c, 404, 'not_found', 'Commande introuvable.');
  const r = await requirePermission(c, 'orders.view');
  if ('error' in r) return r.error;
  const { orderEvents: ev, reasons: rs, user } = schema;
  const rows = await inAgency(r.m.agency.id, r.session.user.id, (tx) =>
    tx
      .select({ kind: ev.kind, from: ev.fromStatus, to: ev.toStatus, actorType: ev.actorType, actor: user.name, reasonKey: rs.defaultKey, reasonLabel: rs.label, text: ev.text, at: ev.occurredAt })
      .from(ev)
      .leftJoin(user, and(eq(ev.actorType, 'member'), eq(user.id, ev.actorId)))
      .leftJoin(rs, eq(rs.id, ev.reasonId))
      .where(and(eq(ev.agencyId, r.m.agency.id), eq(ev.orderId, id.data)))
      .orderBy(desc(ev.occurredAt), desc(ev.id)),
  );
  return c.json({ events: rows });
});

const editSchema = fieldsSchema;

/** Modifier une commande en attente ou en cours ; chaque champ changé est tracé (« Frais modifiés 1 500 F → 1 000 F »). */
orders.patch('/orders/:id', async (c) => {
  const id = z.uuid().safeParse(c.req.param('id'));
  if (!id.success) return fail(c, 404, 'not_found', 'Commande introuvable.');
  const b = await parseBody(c, editSchema);
  if ('error' in b) return b.error;
  const r = await requirePermission(c, 'orders.edit');
  if ('error' in r) return r.error;
  const d = b.data;
  const { orders: o, partners: p, orderItems, orderEvents } = schema;
  const agencyId = r.m.agency.id;
  const userId = r.session.user.id;
  const [current] = await inAgency(agencyId, userId, (tx) => tx.select({ deliveryHour: o.deliveryHour, phone: o.customerPhone }).from(o).where(and(eq(o.id, id.data), eq(o.agencyId, agencyId))));
  if (!current) return fail(c, 404, 'not_found', 'Commande introuvable.');
  const v = await validateFields(c, d, r.m.agency, current.deliveryHour);
  if ('error' in v) return v.error;
  // Liste noire : seulement si le numéro change, l'agence a déjà été avertie à la création.
  const flagged = v.phone.e164 !== current.phone && (await flaggedError(c, agencyId, userId, v.phone.e164, d.confirmFlagged));
  if (flagged) return flagged;

  const result = await inAgency(agencyId, userId, async (tx) => {
    const [row] = await tx.select().from(o).where(and(eq(o.id, id.data), eq(o.agencyId, agencyId))).for('update');
    if (!row) return { error: 'not_found' as const };
    if (row.status !== 'pending' && row.status !== 'in_progress') return { error: 'closed' as const };
    const [partner] = await tx.select({ id: p.id }).from(p).where(and(eq(p.id, d.partnerId), eq(p.agencyId, agencyId), eq(p.status, 'active')));
    if (!partner) return { error: 'partner' as const };
    const stock = await checkStockItems(tx, agencyId, d.partnerId, d.type, d.items, row.id);
    if (!stock.ok) return { stock };
    const items = await tx.select({ label: orderItems.label, quantity: orderItems.quantity }).from(orderItems).where(eq(orderItems.orderId, row.id)).orderBy(orderItems.position);
    const itemsText = (list: { label: string; quantity: number }[]) => list.map((it) => `${it.label} × ${it.quantity}`).join(', ');

    const next = {
      partnerId: d.partnerId,
      type: d.type,
      amountToCollect: v.amount,
      fee: v.fee,
      shipmentCost: v.shipmentCost,
      deliveryHour: d.deliveryHour,
      place: d.place,
      customerPhone: v.phone.e164,
      note: d.note || null,
    };
    // Valeurs tracées en clair, sauf les données personnelles (lieu, téléphone, note) : seul le champ est noté.
    const PERSONAL = new Set(['place', 'customerPhone', 'note']);
    const changes: { field: string; from?: unknown; to?: unknown }[] = [];
    for (const [field, value] of Object.entries(next)) {
      const before = row[field as keyof typeof next];
      if (before !== value) changes.push(PERSONAL.has(field) ? { field } : { field, from: before, to: value });
    }
    const itemsChanged = itemsText(items) !== itemsText(stock.items);
    // Articles déjà sortis du dépôt : on ne change plus les produits d'une commande lancée avec stock.
    if (itemsChanged && row.status === 'in_progress' && stock.items.some((i) => i.productId)) return { error: 'stock_locked' as const };
    if (itemsChanged) changes.push({ field: 'items', from: itemsText(items), to: itemsText(stock.items) });
    if (!changes.length) return { ok: true as const };

    const now = new Date();
    await tx.update(o).set({ ...next, updatedAt: now }).where(eq(o.id, row.id));
    if (itemsChanged) {
      await tx.delete(orderItems).where(eq(orderItems.orderId, row.id));
      await tx.insert(orderItems).values(stock.items.map((it, i) => ({ id: uuidv7(), agencyId, orderId: row.id, label: it.label, quantity: it.quantity, productId: it.productId, position: i })));
    }
    await tx.insert(orderEvents).values(
      changes.map((ch) => ({ id: uuidv7(), agencyId, orderId: row.id, kind: 'edited', fromStatus: row.status, toStatus: row.status, actorType: 'member', actorId: userId, text: JSON.stringify(ch), occurredAt: now })),
    );
    await notifyAgency(tx, agencyId, { kind: 'order', id: row.id, number: formatOrderNumber(r.m.agency.orderPrefix, row.number), status: row.status, event: 'edited', actor: userId, partner: row.partnerId });
    return { ok: true as const };
  });
  if ('stock' in result) return stockError(c, result.stock!);
  if ('error' in result) {
    if (result.error === 'stock_locked') return fail(c, 409, 'stock_locked', 'Commande lancée : ses produits ne changent plus.', { field: 'items' });
    if (result.error === 'not_found') return fail(c, 404, 'not_found', 'Commande introuvable.');
    if (result.error === 'partner') return fail(c, 400, 'invalid_body', 'Partenaire introuvable ou inactif.', { field: 'partnerId' });
    return fail(c, 409, 'invalid_transition', 'Commande terminée : elle ne se modifie plus.');
  }
  return c.json({ status: 'ok' });
});

/**
 * Flux temps réel du back-office (SSE, décision du 21/11) : un message minimal par changement de commande de l'agence.
 * Le navigateur se reconnecte seul ; un battement toutes les 25 s garde la connexion ouverte derrière les proxys.
 */
orders.get('/events', async (c) => {
  const r = await requirePermission(c, 'orders.view');
  if ('error' in r) return r.error;
  return streamSSE(c, async (stream) => {
    const unsubscribe = subscribe(r.m.agency.id, (event) => void stream.writeSSE({ event: event.kind, data: JSON.stringify(event) }));
    stream.onAbort(unsubscribe);
    await stream.writeSSE({ event: 'ready', data: '{}' });
    while (!stream.aborted) {
      await stream.sleep(25_000);
      if (!stream.aborted) await stream.write(': ping\n\n');
    }
    unsubscribe();
  });
});
