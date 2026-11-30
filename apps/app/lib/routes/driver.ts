import { formatOrderNumber, nationalPhone, transition, uuidv7 } from '@koeda/core';
import { NO_AGENCY, schema, type Tx } from '@koeda/db';
import { and, asc, desc, eq, gte, inArray, isNull, ne, or, sql } from 'drizzle-orm';
import { Hono, type Context } from 'hono';
import { streamSSE } from 'hono/streaming';
import { createHash, randomBytes } from 'node:crypto';
import { z } from 'zod';
import { loadDriverCash } from '../cash-data';
import { getDb } from '../db';
import { clearFailures, lockedUntil, recordFailure } from '../login-guard';
import { hashActivationCode, sameHash } from '../driver-code';
import { fail, parseBody, type ApiEnv } from '../http';
import { inAgency, type Membership } from '../membership';
import { businessDay } from '../money-day';
import { currencyDecimals } from '../network-data';
import { membersWith, notify, notifyPartnerClosed } from '../notify';
import { notifyAgency, subscribe } from '../realtime';
import { readSupport, supportBody, supportFaq, writeSupport } from './support';
import { stockOnTransition } from '../stock-moves';

/**
 * API de l'app livreur (CDC § 7.4, § 8.5) : activation par numéro + code, jeton Bearer, synchronisation,
 * actions hors ligne rejouables. Le livreur ne voit JAMAIS les frais de livraison (aucune colonne `fee` renvoyée).
 */
export const driver = new Hono<ApiEnv>();
const MAX_ATTEMPTS = 5;
const hashToken = (t: string) => createHash('sha256').update(t).digest('hex');
const digitsOf = (phone: string) => phone.replace(/\D/g, '').replace(/^00/, '').replace(/^0/, '');

/** Activation (D-01) : numéro + code à 6 chiffres, 10 min, 5 essais ; même réponse pour tout refus. */
driver.post('/activate', async (c) => {
  const b = await parseBody(c, z.object({ phone: z.string().max(32), code: z.string().regex(/^\d{6}$/), device: z.string().trim().max(80).optional(), version: z.string().max(20).optional() }));
  if ('error' in b) return b.error;
  const digits = digitsOf(b.data.phone);
  if (digits.length < 8) return fail(c, 400, 'invalid_body', 'Numéro invalide.', { field: 'phone' });
  // CDC § 7.4 : 5 codes faux → numéro bloqué 15 minutes.
  const ip = c.req.header('x-real-ip') ?? 'local';
  if (await lockedUntil(digits, ip, 'phone')) return fail(c, 429, 'locked', 'Trop d’essais. Réessayez dans 15 minutes.');
  const token = randomBytes(32).toString('base64url');
  const result = await getDb().db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.driver_activation', 'on', true), set_config('app.agency_id', ${NO_AGENCY}, true), set_config('app.actor_id', ${NO_AGENCY}, true)`);
    const d = schema.drivers;
    const k = schema.driverActivationCodes;
    const candidates = await tx
      .select({ codeId: k.id, hash: k.codeHash, attempts: k.attempts, driverId: d.id, agencyId: d.agencyId, name: d.name })
      .from(k)
      .innerJoin(d, eq(d.id, k.driverId))
      .where(sql`${d.phone} like ${`%${digits}`}`);
    await tx.execute(sql`select set_config('app.driver_activation', '', true)`);
    const hit = candidates.find((x) => x.attempts < MAX_ATTEMPTS && sameHash(x.hash, hashActivationCode(x.driverId, b.data.code)));
    for (const x of candidates.filter((y) => y !== hit)) {
      await tx.execute(sql`select set_config('app.agency_id', ${x.agencyId}, true)`);
      await tx.update(k).set({ attempts: sql`${k.attempts} + 1`, ...(x.attempts + 1 >= MAX_ATTEMPTS && { replacedAt: new Date() }) }).where(eq(k.id, x.codeId));
    }
    if (!hit) return { error: candidates.length ? Math.max(0, MAX_ATTEMPTS - 1 - Math.max(...candidates.map((x) => x.attempts))) : 0 };
    await tx.execute(sql`select set_config('app.agency_id', ${hit.agencyId}, true), set_config('app.actor_id', ${hit.driverId}, true)`);
    await tx.update(k).set({ usedAt: new Date() }).where(eq(k.id, hit.codeId));
    await tx.update(d).set({ status: 'active', updatedAt: new Date() }).where(and(eq(d.id, hit.driverId), eq(d.status, 'pending')));
    // Un seul téléphone par livreur : le nouveau code déconnecte l'ancien appareil.
    await tx.update(schema.driverSessions).set({ revokedAt: new Date() }).where(and(eq(schema.driverSessions.driverId, hit.driverId), isNull(schema.driverSessions.revokedAt)));
    await tx.insert(schema.driverSessions).values({ id: uuidv7(), agencyId: hit.agencyId, driverId: hit.driverId, tokenHash: hashToken(token), device: b.data.device, appVersion: b.data.version });
    const [a] = await tx.select({ name: schema.agencies.name }).from(schema.agencies).where(eq(schema.agencies.id, hit.agencyId));
    return { driver: hit.name, agency: a?.name ?? '' };
  });
  if ('error' in result) {
    const left = await recordFailure(digits, ip, 'phone');
    if (!left) return fail(c, 429, 'locked', 'Trop d’essais. Réessayez dans 15 minutes.');
    return fail(c, 401, 'invalid_code', 'Code invalide ou expiré.', { remaining: Math.min(result.error ?? 0, left) });
  }
  await clearFailures(digits, 'phone');
  return c.json({ token, ...result }, 201);
});

type DriverCtx = { sessionId: string; driverId: string; agencyId: string; name: string };

/** Jeton Bearer → livreur actif de son agence ; session fermée par l'agence ou livreur suspendu = 401. */
async function auth(c: Context<ApiEnv>): Promise<DriverCtx | { error: Response }> {
  const token = c.req.header('authorization')?.match(/^Bearer ([\w-]{20,})$/)?.[1] ?? c.req.query('token');
  if (!token) return { error: fail(c, 401, 'unauthenticated', 'Activez ce téléphone.') };
  const found = await getDb().db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.driver_token', ${hashToken(token)}, true), set_config('app.agency_id', ${NO_AGENCY}, true), set_config('app.actor_id', ${NO_AGENCY}, true)`);
    const s = schema.driverSessions;
    const [row] = await tx.select().from(s).where(and(eq(s.tokenHash, hashToken(token)), isNull(s.revokedAt)));
    if (!row) return null;
    await tx.execute(sql`select set_config('app.agency_id', ${row.agencyId}, true), set_config('app.actor_id', ${row.driverId}, true)`);
    const [d] = await tx.select({ name: schema.drivers.name, status: schema.drivers.status }).from(schema.drivers).where(eq(schema.drivers.id, row.driverId));
    if (!d || (d.status !== 'active' && d.status !== 'pending')) return null;
    if (Date.now() - +row.lastSeenAt > 5 * 60_000) await tx.update(s).set({ lastSeenAt: new Date() }).where(eq(s.id, row.id));
    return { sessionId: row.id, driverId: row.driverId, agencyId: row.agencyId, name: d.name };
  });
  return found ?? { error: fail(c, 401, 'session_closed', 'Ce téléphone a été déconnecté par votre agence.') };
}
const run = <T,>(d: DriverCtx, fn: (tx: Tx) => Promise<T>) => inAgency(d.agencyId, d.driverId, fn);

/** Lignes envoyées au téléphone : montant à collecter seulement, jamais les frais. */
async function orderRows(tx: Tx, d: DriverCtx, where: ReturnType<typeof and>) {
  const o = schema.orders;
  const rows = await tx
    .select({ id: o.id, number: o.number, status: o.status, type: o.type, amount: o.amountToCollect, place: o.place, phone: o.customerPhone, note: o.note, hour: o.deliveryHour, launchedAt: o.launchedAt, closedAt: o.closedAt, rescheduled: o.rescheduledText, partner: schema.partners.displayName, partnerPhone: schema.partners.phone })
    .from(o)
    .innerJoin(schema.partners, eq(schema.partners.id, o.partnerId))
    .where(where)
    .orderBy(desc(o.launchedAt))
    .limit(400);
  const ids = rows.map((r) => r.id);
  const items = ids.length ? await tx.select({ orderId: schema.orderItems.orderId, label: schema.orderItems.label, quantity: schema.orderItems.quantity }).from(schema.orderItems).where(inArray(schema.orderItems.orderId, ids)).orderBy(asc(schema.orderItems.position)) : [];
  // Motif du dernier échec ou de la dernière annulation (fil de la journée, D-10).
  const e = schema.orderEvents;
  const why = ids.length ? await tx.selectDistinctOn([e.orderId], { orderId: e.orderId, reasonId: e.reasonId, text: e.text }).from(e).where(and(inArray(e.orderId, ids), inArray(e.kind, ['failed', 'cancelled']))).orderBy(e.orderId, desc(e.occurredAt)) : [];
  return rows.map((r) => {
    const w = why.find((x) => x.orderId === r.id);
    return { ...r, phoneDisplay: nationalPhone(r.phone), launchedAt: r.launchedAt?.toISOString() ?? null, closedAt: r.closedAt?.toISOString() ?? null, why: w ? { reasonId: w.reasonId, text: w.text } : null, items: items.filter((i) => i.orderId === r.id).map(({ label, quantity }) => ({ label, quantity })) };
  });
}

/** Synchronisation (démarrage, retour du réseau, « Synchroniser maintenant ») : tout ce que l'app garde hors ligne. */
driver.get('/sync', async (c) => {
  const d = await auth(c);
  if ('error' in d) return d.error;
  const o = schema.orders;
  const data = await run(d, async (tx) => {
    const [agency] = await tx.select().from(schema.agencies).where(eq(schema.agencies.id, d.agencyId));
    const owner = (await tx.select({ phone: schema.user.phone }).from(schema.members).innerJoin(schema.user, eq(schema.user.id, schema.members.userId)).where(and(eq(schema.members.agencyId, d.agencyId), eq(schema.members.isOwner, true))))[0];
    const since = new Date(Date.now() - 30 * 86_400_000);
    const orders = await orderRows(tx, d, and(eq(o.driverId, d.driverId), or(eq(o.status, 'in_progress'), gte(o.closedAt, since))));
    const reasons = await tx.select({ id: schema.reasons.id, kind: schema.reasons.kind, key: schema.reasons.defaultKey, label: schema.reasons.label }).from(schema.reasons).where(and(eq(schema.reasons.agencyId, d.agencyId), eq(schema.reasons.hidden, false)));
    return { agency: agency!, owner, orders, reasons };
  });
  const a = data.agency;
  const cash = await loadDriverCash({ agency: a } as Membership, d.driverId, d.driverId); // shortcut: seule `agency` est lue par loadDriverCash
  return c.json({
    driver: { id: d.driverId, name: d.name },
    agency: { name: a.name, city: a.city, prefix: a.orderPrefix, phone: data.owner?.phone ?? null, currency: a.currencyCode, decimals: await currencyDecimals(a.currencyCode), timezone: a.timezone, commission: a.driverCommission },
    day: businessDay(a.timezone).day,
    orders: data.orders.map((x) => ({ ...x, number: formatOrderNumber(a.orderPrefix, x.number) })),
    reasons: data.reasons,
    cash: cash && { row: cash.row, parcels: cash.parcels, handovers: cash.handovers.map((h) => ({ number: h.number, amount: h.amount, at: h.at, by: h.by })) },
    serverTime: new Date().toISOString(),
  });
});

const actionSchema = z.object({
  id: z.uuid(), // identifiant créé par le téléphone : une action envoyée deux fois n'est appliquée qu'une fois
  orderId: z.uuid(),
  action: z.enum(['deliver', 'fail', 'cancel']),
  amount: z.number().int().min(0).max(1e12).optional(), // « Le montant est différent »
  reasonId: z.uuid().nullable().optional(),
  text: z.string().trim().max(500).optional(),
  reschedule: z.string().trim().max(120).optional(),
  at: z.iso.datetime(), // heure réelle sur le téléphone
});

/**
 * File d'actions hors ligne (CDC § 8.5.7) : appliquées dans l'ordre, chacune une seule fois (id = événement).
 * Conflit : commande réaffectée pendant que le livreur était hors ligne et qu'il l'a livrée → la livraison avec
 * encaissement l'emporte, le propriétaire reçoit une alerte à trancher.
 */
driver.post('/actions', async (c) => {
  const b = await parseBody(c, z.object({ actions: z.array(actionSchema).min(1).max(100) }));
  if ('error' in b) return b.error;
  const d = await auth(c);
  if ('error' in d) return d.error;
  const results: { id: string; status: 'applied' | 'duplicate' | 'rejected'; reason?: string }[] = [];
  for (const a of b.data.actions) {
    const text = a.text ?? '';
    if (a.action === 'fail' && text.length < 10) {
      results.push({ id: a.id, status: 'rejected', reason: 'text' });
      continue;
    }
    if (a.action === 'cancel' && !a.reasonId && text.length < 3) {
      results.push({ id: a.id, status: 'rejected', reason: 'reason' });
      continue;
    }
    const outcome = await run(d, async (tx) => {
      const ev = schema.orderEvents;
      const [done] = await tx.select({ id: ev.id }).from(ev).where(eq(ev.id, a.id));
      if (done) return { status: 'duplicate' as const };
      const o = schema.orders;
      const [row] = await tx.select({ id: o.id, status: o.status, driverId: o.driverId, type: o.type, partnerId: o.partnerId, number: o.number, amount: o.amountToCollect, launchedAt: o.launchedAt }).from(o).where(eq(o.id, a.orderId)).for('update');
      if (!row) return { status: 'rejected' as const, reason: 'not_found' };
      const reassigned = row.driverId !== d.driverId;
      if (reassigned && a.action !== 'deliver') return { status: 'rejected' as const, reason: 'reassigned' };
      const to = transition(a.action, row.status, { hasDriver: true });
      if (!to) return { status: 'rejected' as const, reason: 'status' };
      if (a.reasonId) {
        const [r] = await tx.select({ id: schema.reasons.id }).from(schema.reasons).where(and(eq(schema.reasons.id, a.reasonId), eq(schema.reasons.kind, a.action === 'fail' ? 'failure' : 'cancel')));
        if (!r) return { status: 'rejected' as const, reason: 'reason' };
      }
      const at = new Date(Math.max(Math.min(Date.parse(a.at), Date.now()), +(row.launchedAt ?? 0))); // heure réelle du téléphone, entre le lancement et maintenant
      const now = new Date();
      const amount = a.action === 'deliver' && a.amount !== undefined && a.amount !== row.amount ? a.amount : undefined;
      await tx
        .update(o)
        .set({ status: to, closedAt: at, updatedAt: now, ...(reassigned && { driverId: d.driverId }), ...(amount !== undefined && { amountToCollect: amount }), ...(a.reschedule && a.action !== 'deliver' && { rescheduledText: a.reschedule }) })
        .where(eq(o.id, row.id));
      await stockOnTransition({ tx, agencyId: d.agencyId, userId: null }, { id: row.id, type: row.type, driverId: d.driverId }, row.status, to);
      await notifyPartnerClosed(tx, d.agencyId, row.id, to);
      const base = { agencyId: d.agencyId, orderId: row.id, actorType: 'driver', actorId: d.driverId, occurredAt: at };
      if (amount !== undefined) await tx.insert(ev).values({ id: uuidv7(), ...base, kind: 'edited', fromStatus: row.status, toStatus: row.status, text: JSON.stringify({ field: 'amountToCollect', from: row.amount, to: amount, why: text }) });
      await tx.insert(ev).values({ id: a.id, ...base, kind: { deliver: 'delivered', fail: 'failed', cancel: 'cancelled' }[a.action], fromStatus: row.status, toStatus: to, reasonId: a.reasonId ?? null, text: text || null });
      if (reassigned) {
        const [agency] = await tx.select({ prefix: schema.agencies.orderPrefix }).from(schema.agencies).where(eq(schema.agencies.id, d.agencyId));
        await notify(tx, d.agencyId, await membersWith(tx, d.agencyId, 'owner'), 'driver_conflict', { driver: d.name, number: formatOrderNumber(agency!.prefix, row.number) }, `/orders?open=${row.id}`);
      }
      await notifyAgency(tx, d.agencyId, { kind: 'order', id: row.id, number: '', status: to, event: { deliver: 'delivered', fail: 'failed', cancel: 'cancelled' }[a.action], actor: null, partner: row.partnerId });
      return { status: 'applied' as const };
    });
    results.push({ id: a.id, ...outcome });
  }
  return c.json({ results });
});

/** Temps réel (SSE) : commandes lancées, retirées ou modifiées pour CE livreur ; le jeton passe dans l'adresse (EventSource). */
driver.get('/events', async (c) => {
  const d = await auth(c);
  if ('error' in d) return d.error;
  const o = schema.orders;
  return streamSSE(c, async (stream) => {
    const unsubscribe = subscribe(d.agencyId, (e) => {
      if (e.kind !== 'order') return;
      // Relu en base : le livreur concerné (lancée pour lui, ou retirée de lui) reçoit un signal sans détail.
      void run(d, (tx) => tx.select({ driverId: o.driverId }).from(o).where(eq(o.id, e.id)))
        .then(([row]) => {
          if (row?.driverId === d.driverId || e.event === 'reassigned') void stream.writeSSE({ event: 'order', data: JSON.stringify({ id: e.id, event: e.event }) });
        })
        .catch((error: unknown) => console.error('Flux livreur', error));
    });
    stream.onAbort(unsubscribe);
    await stream.writeSSE({ event: 'ready', data: '{}' });
    while (!stream.aborted) {
      await stream.sleep(25_000);
      if (!stream.aborted) await stream.write(': ping\n\n');
    }
    unsubscribe();
  });
});

/** Jeton FCM du téléphone (utilisé dès que Firebase est branché). */
driver.post('/push-token', async (c) => {
  const b = await parseBody(c, z.object({ token: z.string().min(20).max(500) }));
  if ('error' in b) return b.error;
  const d = await auth(c);
  if ('error' in d) return d.error;
  await run(d, (tx) => tx.update(schema.driverSessions).set({ pushToken: b.data.token }).where(eq(schema.driverSessions.id, d.sessionId)));
  return c.json({ status: 'ok' });
});

driver.post('/logout', async (c) => {
  const d = await auth(c);
  if ('error' in d) return d.error;
  await run(d, (tx) => tx.update(schema.driverSessions).set({ revokedAt: new Date() }).where(eq(schema.driverSessions.id, d.sessionId)));
  return c.json({ status: 'ok' });
});

/** Support (décision du 29/11) : le livreur écrit à l'équipe Koeda depuis Réglages ; sa conversation est rattachée à son agence. */
driver.get('/support', async (c) => {
  const d = await auth(c);
  if ('error' in d) return d.error;
  const data = await run(d, (tx) => readSupport(tx, { partnerId: null, driverId: d.driverId }));
  return c.json({ ...data, faq: await supportFaq(c.req.query('lang') === 'en' ? 'en' : 'fr') });
});

driver.post('/support/messages', async (c) => {
  const b = await parseBody(c, supportBody);
  if ('error' in b) return b.error;
  const d = await auth(c);
  if ('error' in d) return d.error;
  await run(d, (tx) => writeSupport(tx, d.agencyId, { partnerId: null, driverId: d.driverId }, { ...b.data, name: d.name, userId: null }));
  return c.json({ status: 'ok' }, 201);
});

/** Historique au-delà des 30 jours gardés sur le téléphone (D-11), dans la limite du détail conservé (90 jours). */
driver.get('/history', async (c) => {
  const d = await auth(c);
  if ('error' in d) return d.error;
  const before = z.iso.date().safeParse(c.req.query('before'));
  const o = schema.orders;
  const end = before.success ? new Date(`${before.data}T00:00:00Z`) : new Date(Date.now() - 30 * 86_400_000);
  const rows = await run(d, (tx) => orderRows(tx, d, and(eq(o.driverId, d.driverId), ne(o.status, 'in_progress'), sql`${o.closedAt} < ${end}`, gte(o.closedAt, new Date(Date.now() - 90 * 86_400_000)))));
  const [a] = await run(d, (tx) => tx.select({ prefix: schema.agencies.orderPrefix }).from(schema.agencies).where(eq(schema.agencies.id, d.agencyId)));
  return c.json({ orders: rows.map((x) => ({ ...x, number: formatOrderNumber(a!.prefix, x.number) })) });
});
