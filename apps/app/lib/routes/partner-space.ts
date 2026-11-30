import { checkPhone, formatOrderNumber, localHour, matchPlace, parseAmount, PLAN_LIMITS, remainingSlots, subscriptionState, uuidv7 } from '@koeda/core';
import { NO_AGENCY, schema } from '@koeda/db';
import { and, desc, eq, gt, isNull, sql } from 'drizzle-orm';
import { Hono, type Context } from 'hono';
import { streamSSE } from 'hono/streaming';
import { z } from 'zod';
import { logActivity } from '../activity';
import { getAuth } from '../auth';
import { readSubscription } from '../billing';
import { getDb } from '../db';
import { env } from '../env';
import { fail, parseBody, requirePermission, sessionOf, type ApiEnv } from '../http';
import { hashInviteToken, INVITE_DAYS, newInviteToken } from '../invite-token';
import { getMembership, inAgency } from '../membership';
import { currencyDecimals } from '../network-data';
import { AGENCY_COOKIE, inPartner, partnerSpace } from '../partner';
import { membersWith, notify, pushTo } from '../notify';
import { notifyAgency, subscribe } from '../realtime';
import { checkStockItems } from '../stock-moves';
import { readSupport, supportBody, supportFaq, writeSupport } from './support';

/** Côté agence : inviter un partenaire à son espace, retirer l'accès (droit « Modifier les partenaires »). */
export const partnerAccess = new Hono<ApiEnv>();

partnerAccess.post('/partners/:id/invite', async (c) => {
  const r = await requirePermission(c, 'partners.edit');
  if ('error' in r) return r.error;
  const id = z.uuid().safeParse(c.req.param('id'));
  if (!id.success) return fail(c, 404, 'not_found', 'Partenaire introuvable.');
  const { token, hash } = newInviteToken();
  const pi = schema.partnerInvitations;
  const partner = await inAgency(r.m.agency.id, r.session.user.id, async (tx) => {
    const [p] = await tx.select({ id: schema.partners.id, whatsapp: schema.partners.whatsapp }).from(schema.partners).where(and(eq(schema.partners.id, id.data), eq(schema.partners.agencyId, r.m.agency.id), eq(schema.partners.status, 'active')));
    if (!p) return null;
    // Un seul lien valable à la fois : le précédent est annulé.
    await tx.update(pi).set({ revokedAt: new Date() }).where(and(eq(pi.partnerId, p.id), isNull(pi.acceptedAt), isNull(pi.revokedAt)));
    await tx.insert(pi).values({ id: uuidv7(), agencyId: r.m.agency.id, partnerId: p.id, tokenHash: hash, expiresAt: new Date(Date.now() + INVITE_DAYS * 86_400_000), invitedBy: r.session.user.id });
    await logActivity(tx, r.m.agency.id, r.session.user.id, 'partner.invited', { partnerId: p.id });
    return p;
  });
  if (!partner) return fail(c, 404, 'not_found', 'Partenaire introuvable.');
  return c.json({ url: `${env().BETTER_AUTH_URL}/p/join?token=${token}`, whatsapp: partner.whatsapp }, 201);
});

partnerAccess.delete('/partners/:id/access', async (c) => {
  const r = await requirePermission(c, 'partners.edit');
  if ('error' in r) return r.error;
  const id = z.uuid().safeParse(c.req.param('id'));
  if (!id.success) return fail(c, 404, 'not_found', 'Partenaire introuvable.');
  await inAgency(r.m.agency.id, r.session.user.id, async (tx) => {
    await tx.delete(schema.partnerLinks).where(and(eq(schema.partnerLinks.partnerId, id.data), eq(schema.partnerLinks.agencyId, r.m.agency.id)));
    await tx.update(schema.partnerInvitations).set({ revokedAt: new Date() }).where(and(eq(schema.partnerInvitations.partnerId, id.data), isNull(schema.partnerInvitations.acceptedAt), isNull(schema.partnerInvitations.revokedAt)));
    await logActivity(tx, r.m.agency.id, r.session.user.id, 'partner.access_removed', { partnerId: id.data });
  });
  return c.json({ status: 'ok' });
});

/** Côté partenaire (/api/p). */
export const partnerSpaceApi = new Hono<ApiEnv>();

/**
 * Connexion par numéro WhatsApp (P-02) : le compte est retrouvé côté serveur, puis Better Auth fait la vraie connexion
 * (anti-robot, blocage après 5 échecs). Numéro inconnu ou ambigu : même réponse qu'un mauvais mot de passe.
 */
partnerSpaceApi.post('/login', async (c) => {
  const b = await parseBody(c, z.object({ phone: z.string().max(32), password: z.string().min(1).max(128) }));
  if ('error' in b) return b.error;
  const digits = b.data.phone.replace(/\D/g, '').replace(/^00/, '').replace(/^0/, '');
  let email = 'inconnu@invalid.koeda';
  if (digits.length >= 8) {
    const { rows } = await getDb().pool.query<{ email: string }>(`select email from auth."user" where whatsapp like $1 limit 2`, [`%${digits}`]);
    if (rows.length === 1) email = rows[0]!.email;
  }
  const res = await getAuth().api.signInEmail({ body: { email, password: b.data.password }, headers: c.req.raw.headers, asResponse: true });
  const body = await res.text();
  const headers = new Headers({ 'content-type': 'application/json' });
  for (const cookie of res.headers.getSetCookie()) headers.append('set-cookie', cookie);
  return new Response(body, { status: res.status, headers });
});

/** Rattachement (P-01) : l'invitation de l'agence vaut confirmation ; le compte connecté s'ajoute à l'agence. */
partnerSpaceApi.post('/accept', async (c) => {
  const b = await parseBody(c, z.object({ token: z.string().min(20).max(100) }));
  if ('error' in b) return b.error;
  const session = await sessionOf(c);
  if (!session) return fail(c, 401, 'unauthenticated', 'Connectez-vous.');
  if (await getMembership(session.user.id)) return fail(c, 409, 'agency_account', 'Ce compte gère déjà une agence.');
  const pi = schema.partnerInvitations;
  const pl = schema.partnerLinks;
  const result = await getDb().db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.partner_invite', ${hashInviteToken(b.data.token)}, true), set_config('app.actor_id', ${session.user.id}, true), set_config('app.agency_id', ${NO_AGENCY}, true)`);
    const [inv] = await tx.select().from(pi).where(and(isNull(pi.acceptedAt), isNull(pi.revokedAt), gt(pi.expiresAt, new Date()))).for('update');
    if (!inv) return 'invalid' as const;
    await tx.execute(sql`select set_config('app.agency_id', ${inv.agencyId}, true)`);
    const [taken] = await tx.select({ userId: pl.userId }).from(pl).where(eq(pl.partnerId, inv.partnerId));
    if (taken && taken.userId !== session.user.id) return 'taken' as const;
    if (!taken) {
      const plan = subscriptionState(await readSubscription(tx, inv.agencyId), Date.now()).plan;
      const max = PLAN_LIMITS[plan].partners;
      const [n] = await tx.select({ n: sql<number>`count(*)::int` }).from(pl).where(eq(pl.agencyId, inv.agencyId));
      if (max !== null && (n?.n ?? 0) >= max) return 'limit' as const;
      const [mine] = await tx.select({ id: pl.id }).from(pl).where(and(eq(pl.agencyId, inv.agencyId), eq(pl.userId, session.user.id)));
      if (mine) return 'taken' as const; // un compte = une fiche par agence
      await tx.insert(pl).values({ id: uuidv7(), agencyId: inv.agencyId, partnerId: inv.partnerId, userId: session.user.id });
    }
    await tx.update(pi).set({ acceptedAt: new Date() }).where(eq(pi.id, inv.id));
    await logActivity(tx, inv.agencyId, session.user.id, 'partner.access_granted', { partnerId: inv.partnerId });
    return inv.agencyId;
  });
  if (result === 'invalid') return fail(c, 410, 'invalid_invitation', "Ce lien d'invitation n'est plus valable.");
  if (result === 'taken') return fail(c, 409, 'partner_taken', 'Cette fiche est déjà reliée à un autre compte.');
  if (result === 'limit') return fail(c, 409, 'partner_limit', 'L’agence a atteint la limite de partenaires connectés de sa formule.');
  c.header('set-cookie', `${AGENCY_COOKIE}=${result}; Path=/; Max-Age=31536000; SameSite=Lax`);
  c.header('set-cookie', 'koeda_pinv=; Path=/; Max-Age=0', { append: true });
  return c.json({ status: 'ok' });
});

/** Partenaire connecté et agence choisie (cookie), sinon réponse d'erreur. */
async function partnerOf(c: Context<ApiEnv>) {
  const session = await sessionOf(c);
  if (!session) return { error: fail(c, 401, 'unauthenticated', 'Connectez-vous.') } as const;
  const wanted = c.req.header('cookie')?.match(new RegExp(`${AGENCY_COOKIE}=([0-9a-f-]{36})`))?.[1];
  const space = await partnerSpace(session.user.id, wanted);
  if (!space) return { error: fail(c, 403, 'forbidden', 'Aucun accès partenaire.') } as const;
  return { session, ctx: space.current } as const;
}

const orderBody = z.object({
  items: z.array(z.object({ label: z.string().trim().min(1).max(120), quantity: z.number().int().min(1).max(999), productId: z.uuid().nullable().optional() })).min(1).max(20),
  amountToCollect: z.string().max(24),
  customerPhone: z.string().max(32),
  place: z.string().trim().min(2).max(160),
  deliveryHour: z.number().int().min(0).max(23).nullable(),
  note: z.string().trim().max(500).optional(),
  clientRequestId: z.uuid(),
});

/**
 * Nouvelle commande (P-04) : arrive « À affecter » dans le pipeline de l'agence, avec un son.
 * Frais fixés par l'agence (zone du lieu, sinon 0 à compléter) ; rejouable sans doublon.
 */
partnerSpaceApi.post('/orders', async (c) => {
  const b = await parseBody(c, orderBody);
  if ('error' in b) return b.error;
  const p = await partnerOf(c);
  if ('error' in p) return p.error;
  const { ctx, session } = p;
  const a = ctx.agency;
  if (subscriptionState(await inAgency(a.id, session.user.id, (tx) => readSubscription(tx, a.id)), Date.now()).status === 'blocked') {
    return fail(c, 423, 'agency_unavailable', 'Votre agence ne peut pas recevoir de commande pour le moment.');
  }
  const d = b.data;
  const amount = parseAmount(d.amountToCollect, await currencyDecimals(a.currencyCode));
  if (amount === null || amount < 0) return fail(c, 400, 'invalid_body', 'Montant invalide.', { field: 'amountToCollect' });
  const phone = checkPhone(d.customerPhone, a.countryCode);
  if (!phone.ok) return fail(c, 400, 'invalid_phone', 'Numéro du client invalide.', { field: 'customerPhone', reason: phone.reason });
  if (d.deliveryHour !== null && !remainingSlots(localHour(new Date(), a.timezone)).includes(d.deliveryHour)) {
    return fail(c, 400, 'invalid_body', 'Ce créneau n’est plus disponible aujourd’hui.', { field: 'deliveryHour' });
  }
  // Tarifs de l'agence : lus hors de la portée partenaire (le partenaire ne voit pas les zones).
  const places = await inAgency(a.id, session.user.id, (tx) =>
    tx.select({ normalized: schema.zonePlaces.normalized, fee: schema.zones.fee }).from(schema.zonePlaces).innerJoin(schema.zones, eq(schema.zones.id, schema.zonePlaces.zoneId)),
  );
  const fee = matchPlace(d.place, places)?.fee ?? 0;
  const o = schema.orders;
  const result = await inPartner(ctx, session.user.id, async (tx) => {
    const [existing] = await tx.select({ id: o.id, number: o.number }).from(o).where(eq(o.clientRequestId, d.clientRequestId));
    if (existing) return { created: existing };
    const stock = await checkStockItems(tx, a.id, ctx.partnerId, 'delivery', d.items);
    if (!stock.ok) return { stock };
    const [counter] = await tx
      .insert(schema.orderCounters)
      .values({ agencyId: a.id, last: 1 })
      .onConflictDoUpdate({ target: schema.orderCounters.agencyId, set: { last: sql`${schema.orderCounters.last} + 1` } })
      .returning({ last: schema.orderCounters.last });
    const id = uuidv7();
    const now = new Date();
    await tx.insert(o).values({
      id,
      agencyId: a.id,
      number: counter!.last,
      partnerId: ctx.partnerId,
      type: 'delivery',
      status: 'pending',
      amountToCollect: amount,
      fee,
      deliveryHour: d.deliveryHour,
      place: d.place,
      customerPhone: phone.e164,
      note: d.note || null,
      origin: 'partner',
      clientRequestId: d.clientRequestId,
      createdBy: session.user.id,
    });
    await tx.insert(schema.orderItems).values(stock.items.map((it, i) => ({ id: uuidv7(), agencyId: a.id, orderId: id, label: it.label, quantity: it.quantity, productId: it.productId, position: i })));
    await tx.insert(schema.orderEvents).values({ id: uuidv7(), agencyId: a.id, orderId: id, kind: 'created', toStatus: 'pending', actorType: 'partner', actorId: session.user.id, occurredAt: now });
    await notifyAgency(tx, a.id, { kind: 'order', id, number: formatOrderNumber(a.orderPrefix, counter!.last), status: 'pending', event: 'created', actor: session.user.id, partner: ctx.partnerId, fromPartner: true });
    return { created: { id, number: counter!.last }, fresh: true, labels: stock.items.map((it) => `${it.label} × ${it.quantity}`).join(', ') };
  });
  if ('stock' in result) {
    const s = result.stock!;
    return s.code === 'stock_product'
      ? fail(c, 400, 'stock_product', 'Choisissez un produit.', { field: `items.${s.index}` })
      : fail(c, 409, 'stock', 'Stock insuffisant.', { field: `items.${s.index}`, available: s.available });
  }
  // Créée maintenant (pas un rejeu) : centre de notifications + Web Push aux membres qui voient les commandes (CDC § 8.11).
  if ('fresh' in result) {
    const data = { partner: ctx.partner.name, number: formatOrderNumber(a.orderPrefix, result.created.number), items: (result.labels ?? "").slice(0, 120), place: d.place };
    const link = `/orders?open=${result.created.id}`;
    const to = await inAgency(a.id, session.user.id, async (tx) => {
      const users = await membersWith(tx, a.id, 'orders.view');
      await notify(tx, a.id, users, 'partner_order', data, link);
      return users;
    });
    pushTo(a.id, session.user.id, to, 'partner_order', data, link);
  }
  return c.json({ id: result.created.id, number: formatOrderNumber(a.orderPrefix, result.created.number) }, 201);
});

/** Signaler un problème (P-09) : contestation reçue dans « Reversements › Contestations » de l'agence. */
partnerSpaceApi.post('/disputes', async (c) => {
  const b = await parseBody(c, z.object({ orderId: z.uuid(), reason: z.enum(['delivered', 'amount', 'fee', 'other']), text: z.string().trim().min(3).max(480) }));
  if ('error' in b) return b.error;
  const p = await partnerOf(c);
  if ('error' in p) return p.error;
  const ok = await inPartner(p.ctx, p.session.user.id, async (tx) => {
    const [order] = await tx.select({ id: schema.orders.id }).from(schema.orders).where(eq(schema.orders.id, b.data.orderId));
    if (!order) return false;
    const [open] = await tx.select({ id: schema.disputes.id }).from(schema.disputes).where(and(eq(schema.disputes.orderId, order.id), isNull(schema.disputes.closedAt)));
    if (!open) await tx.insert(schema.disputes).values({ id: uuidv7(), agencyId: p.ctx.agencyId, orderId: order.id, partnerId: p.ctx.partnerId, claim: `[${b.data.reason}] ${b.data.text}`, openedBy: p.session.user.id });
    await notifyAgency(tx, p.ctx.agencyId, { kind: 'money', event: 'dispute', actor: p.session.user.id });
    return true;
  });
  return ok ? c.json({ status: 'ok' }, 201) : fail(c, 404, 'not_found', 'Commande introuvable.');
});

/** Temps réel (SSE) : seulement les changements des commandes de CE partenaire, sans l'auteur. */
/** Cloche de l'espace partenaire (P-03) : ses notifications seulement (RLS own_rows + portée partenaire). */
partnerSpaceApi.get('/notifications', async (c) => {
  const p = await partnerOf(c);
  if ('error' in p) return p.error;
  const n = schema.notifications;
  const rows = await inPartner(p.ctx, p.session.user.id, (tx) =>
    tx.select({ id: n.id, kind: n.kind, data: n.data, link: n.link, read: n.readAt, at: n.createdAt }).from(n).where(eq(n.userId, p.session.user.id)).orderBy(desc(n.createdAt)).limit(50),
  );
  return c.json({ items: rows.map((x) => ({ ...x, read: !!x.read, at: x.at.toISOString() })) });
});

/** Support (décision du 29/11) : le partenaire écrit à l'équipe Koeda ; sa conversation est rattachée à l'agence courante. */
partnerSpaceApi.get('/support', async (c) => {
  const p = await partnerOf(c);
  if ('error' in p) return p.error;
  const data = await inPartner(p.ctx, p.session.user.id, (tx) => readSupport(tx, { partnerId: p.ctx.partnerId, driverId: null }));
  const lang = (p.session.user as { locale?: string }).locale === 'en' ? 'en' : 'fr';
  return c.json({ ...data, faq: await supportFaq(lang) });
});

partnerSpaceApi.post('/support/messages', async (c) => {
  const b = await parseBody(c, supportBody);
  if ('error' in b) return b.error;
  const p = await partnerOf(c);
  if ('error' in p) return p.error;
  await inPartner(p.ctx, p.session.user.id, (tx) => writeSupport(tx, p.ctx.agencyId, { partnerId: p.ctx.partnerId, driverId: null }, { ...b.data, name: p.session.user.name, userId: p.session.user.id }));
  return c.json({ status: 'ok' }, 201);
});

partnerSpaceApi.post('/notifications/read', async (c) => {
  const p = await partnerOf(c);
  if ('error' in p) return p.error;
  const n = schema.notifications;
  await inPartner(p.ctx, p.session.user.id, (tx) => tx.update(n).set({ readAt: new Date() }).where(and(eq(n.userId, p.session.user.id), isNull(n.readAt))));
  return c.json({ status: 'ok' });
});

partnerSpaceApi.delete('/notifications/:id?', async (c) => {
  const p = await partnerOf(c);
  if ('error' in p) return p.error;
  const id = c.req.param('id');
  if (id && !z.uuid().safeParse(id).success) return fail(c, 404, 'not_found', 'Notification introuvable.');
  const n = schema.notifications;
  await inPartner(p.ctx, p.session.user.id, (tx) => tx.delete(n).where(and(eq(n.userId, p.session.user.id), id ? eq(n.id, id) : undefined)));
  return c.json({ status: 'ok' });
});

partnerSpaceApi.get('/events', async (c) => {
  const p = await partnerOf(c);
  if ('error' in p) return p.error;
  const { agencyId, partnerId } = p.ctx;
  return streamSSE(c, async (stream) => {
    const unsubscribe = subscribe(agencyId, (e) => {
      if (e.kind === 'order' && e.partner === partnerId) void stream.writeSSE({ event: 'order', data: JSON.stringify({ id: e.id, status: e.status, event: e.event }) });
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
