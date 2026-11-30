import { checkPhone, DURATIONS, planPrice, PLANS, uuidv7, type Duration } from '@koeda/core';
import { NO_AGENCY, schema } from '@koeda/db';
import { and, eq, sql } from 'drizzle-orm';
import { Hono, type Context } from 'hono';
import { createHash, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { logActivity } from '../activity';
import { applyPaymentStatus, billingCurrency, priceList } from '../billing';
import { getDb } from '../db';
import { env, hasKpay, hasSaspay } from '../env';
import { fail, parseBody, requireMember, type ApiEnv } from '../http';
import { getPayment, initPayment, isFinal, kpayResult, validSignature } from '../kpay';
import { inAgency } from '../membership';
import { reportError } from '../ops';
import { isOutage, kpayFailed, methodsOf, providerOf, providersFor, type Provider } from '../payment-router';
import { checkoutStatus, createCheckout, paidSessions, saspayResult, validWebhook } from '../saspay';

/** Abonnement (CDC § 8.15) : propriétaire seulement ; montant toujours recalculé ici ; KPay puis SasPay en relais. */
export const billing = new Hono<ApiEnv>();

const owner = async (c: Parameters<typeof requireMember>[0]) => {
  const r = await requireMember(c);
  if ('error' in r) return r;
  return r.m.member.isOwner ? r : ({ error: fail(c, 403, 'forbidden', 'Réservé au propriétaire.') } as const);
};
const p = schema.subscriptionPayments;

billing.post('/pay', async (c) => {
  const b = await parseBody(
    c,
    z.object({
      plan: z.enum(PLANS),
      months: z.union(DURATIONS.map((d) => z.literal(d)) as [z.ZodLiteral<Duration>, ...z.ZodLiteral<Duration>[]]),
      method: z.enum(['orange', 'mtn', 'card', 'checkout']),
      phone: z.string().max(32).optional(),
      clientRequestId: z.uuid(),
    }),
  );
  if ('error' in b) return b.error;
  const r = await owner(c);
  if ('error' in r) return r.error;
  const a = r.m.agency;
  const d = b.data;
  if (!methodsOf(a.countryCode).includes(d.method)) return fail(c, 400, 'invalid_body', 'Moyen indisponible.', { field: 'method' });
  const providers = await providersFor(a.countryCode, d.method);
  if (!providers.length) return fail(c, 503, 'kpay_unavailable', 'Paiement momentanément indisponible.');
  const phone = d.method === 'card' || d.method === 'checkout' ? null : checkPhone(d.phone ?? '', a.countryCode);
  if (phone && !phone.ok) return fail(c, 400, 'invalid_body', 'Numéro invalide.', { field: 'phone', reason: phone.reason });
  const currency = billingCurrency(a.currencyCode);
  const amount = planPrice((await priceList(currency))[d.plan], d.months);
  const id = uuidv7();

  // Idempotence : un second envoi du même formulaire renvoie le même paiement.
  const row = await inAgency(a.id, r.session.user.id, async (tx) => {
    const [created] = await tx
      .insert(p)
      .values({ id, agencyId: a.id, plan: d.plan, months: d.months, amount, currencyCode: currency, method: d.method, phone: phone?.ok ? phone.e164 : null, clientRequestId: d.clientRequestId, createdBy: r.session.user.id })
      .onConflictDoNothing()
      .returning();
    if (created) await logActivity(tx, a.id, r.session.user.id, 'billing.initiated', { plan: d.plan, months: d.months, amount });
    return created ?? (await tx.select().from(p).where(and(eq(p.agencyId, a.id), eq(p.clientRequestId, d.clientRequestId))))[0]!;
  });
  if (row.id !== id) return c.json({ id: row.id, status: row.status });

  const description = `Koeda ${d.plan} · ${d.months} mois`;
  const returnUrl = `${env().BETTER_AUTH_URL}/paiement/retour?payment=${id}`;
  const e164 = phone?.ok ? phone.e164 : null;
  // Chaque prestataire à son tour : on ne passe au suivant que sur une panne (jamais sur un numéro refusé).
  let last: { status: number; message: string } = { status: 503, message: 'Aucun prestataire' };
  for (const provider of providers) {
    const started: { ok: true; ref: string; reference: string | null; url: string | null } | { ok: false; status: number; message: string } =
      provider === 'kpay'
        ? await initPayment(
            d.method === 'card' || d.method === 'checkout'
              ? { amount, currency, externalId: id, description, paymentMethod: 'CARD', returnUrl }
              : { amount, currency, externalId: id, description, provider: providerOf(a.countryCode, d.method)!, phoneNumber: e164!.slice(1) },
          ).then((x) => (x.ok ? { ok: true as const, ref: x.tx.id, reference: x.tx.reference, url: x.tx.paymentUrl ?? null } : x))
        : await createCheckout({ paymentId: id, amount, currency, country: a.countryCode, description, customerName: a.name, phone: e164, returnUrl }).then((x) =>
            x.ok ? { ok: true as const, ref: x.id, reference: null, url: x.url } : x,
          );
    if (started.ok) {
      await inAgency(a.id, r.session.user.id, (t) => t.update(p).set({ status: 'pending', provider, kpayId: started.ref, kpayReference: started.reference }).where(eq(p.id, id)));
      return c.json({ id, status: 'pending', paymentUrl: started.url }, 201);
    }
    last = started;
    console.error(JSON.stringify({ level: 'error', ref: c.get('requestId'), message: `initiation ${provider} refusée`, status: started.status }));
    if (provider === 'kpay' && isOutage(started.status)) await kpayFailed(started.message);
    if (!isOutage(started.status)) break;
  }
  await inAgency(a.id, r.session.user.id, (t) => t.update(p).set({ status: 'failed', failure: last.message.slice(0, 200) }).where(eq(p.id, id)));
  if (isOutage(last.status)) return fail(c, 503, 'kpay_unavailable', 'Paiement momentanément indisponible.');
  return fail(c, last.status === 400 || last.status === 422 ? 400 : 502, 'kpay_refused', 'Le paiement n’a pas pu démarrer.', { reason: last.message.slice(0, 120) });
});

/** Relecture chez le prestataire du paiement (le statut n'en vient jamais d'ailleurs). */
async function recheck(pay: { id: string; provider: Provider; kpayId: string | null }) {
  if (!pay.kpayId) return;
  if (pay.provider === 'kpay' && hasKpay(env())) {
    const res = await getPayment(pay.kpayId);
    if (res.ok) await applyPaymentStatus(pay.id, (row) => kpayResult(row, res.tx));
  } else if (pay.provider === 'saspay' && hasSaspay(env())) {
    const res = await checkoutStatus(pay.kpayId);
    if (res.ok) await applyPaymentStatus(pay.id, (row) => (row.kpayId === pay.kpayId ? saspayResult(res.value) : { status: 'failed', reference: null, failure: 'mismatch' }));
  }
}

/** Suivi d'un paiement : relit le prestataire au plus toutes les 5 s tant qu'il n'est pas terminé. */
billing.get('/payments/:id', async (c) => {
  const r = await owner(c);
  if ('error' in r) return r.error;
  const id = z.uuid().safeParse(c.req.param('id'));
  if (!id.success) return fail(c, 404, 'not_found', 'Paiement introuvable.');
  const read = () => inAgency(r.m.agency.id, r.session.user.id, async (tx) => (await tx.select().from(p).where(eq(p.id, id.data)))[0]);
  let pay = await read();
  if (!pay) return fail(c, 404, 'not_found', 'Paiement introuvable.');
  if (pay.status === 'pending' && (!pay.checkedAt || Date.now() - +pay.checkedAt > 5000)) {
    await recheck(pay);
    pay = (await read())!;
  }
  return c.json({ status: pay.status, failure: pay.failure });
});

/** Webhook refusé : compté dans le suivi des erreurs (console, contrôle des paiements), sans contenu. */
async function refused(c: Context<ApiEnv>, route: string) {
  await reportError({ message: 'Webhook refusé : signature ou horodatage invalide', route, requestId: c.get('requestId') });
  return c.text('Signature invalide', 401);
}

/** Webhook KPay : signature vérifiée sur le corps brut, puis statut relu chez KPay avant toute écriture. */
export const kpayWebhook = new Hono<ApiEnv>();
kpayWebhook.post('/webhook', async (c) => {
  if (!hasKpay(env())) return c.text('Indisponible', 503);
  const raw = await c.req.text();
  if (!validSignature(raw, c.req.header('x-kpay-signature'))) return refused(c, 'POST /api/kpay/webhook');
  const event = z.object({ paymentId: z.string().max(100), externalId: z.string().max(100), status: z.string().max(20) }).safeParse(JSON.parse(raw || '{}'));
  if (!event.success || !z.uuid().safeParse(event.data.externalId).success) return c.text('OK'); // pas un paiement d'abonnement
  if (!isFinal(event.data.status)) return c.text('OK');
  const res = await getPayment(event.data.paymentId);
  if (!res.ok) return c.text('Relecture impossible', 503); // KPay réessaiera
  await applyPaymentStatus(event.data.externalId, (row) => kpayResult(row, res.tx));
  return c.text('OK');
});

/**
 * Webhook SasPay : âge et signature vérifiés sur le corps brut. Le corps ne porte pas notre identifiant :
 * on retrouve le paiement par les sessions payées (metadata.payment_id), puis on relit son statut chez SasPay.
 */
export const saspayWebhook = new Hono<ApiEnv>();
saspayWebhook.post('/webhook', async (c) => {
  if (!hasSaspay(env())) return c.text('Indisponible', 503);
  const raw = await c.req.text();
  if (!validWebhook(raw, c.req.header('x-webhook-signature'), c.req.header('x-webhook-timestamp'))) return refused(c, 'POST /api/saspay/webhook');
  const event = z.object({ event: z.string().max(60), data: z.object({ id: z.string().max(100) }).partial().optional() }).safeParse(JSON.parse(raw || '{}'));
  if (!event.success || event.data.event !== 'transaction.success' || !event.data.data?.id) return c.text('OK');
  const session = (await paidSessions()).find((x) => x.transaction === event.data.data!.id && z.uuid().safeParse(x.paymentId).success);
  if (!session) return c.text('OK'); // pas un paiement d'abonnement (ou relu plus tard par le worker)
  const res = await checkoutStatus(session.id);
  if (!res.ok) return c.text('Relecture impossible', 503); // SasPay réessaiera
  await applyPaymentStatus(session.paymentId, (row) => (row.provider === 'saspay' && row.kpayId === session.id ? saspayResult(res.value) : { status: 'failed', reference: null, failure: 'mismatch' }));
  return c.text('OK');
});

/**
 * Relecture demandée par le worker (toutes les 2 min, ou « Vérifier maintenant » dans la console). Authentifiée par
 * WORKER_SECRET ; le paiement est lu par son identifiant seul (politique app.kpay_payment), jamais listé.
 */
export const internalBilling = new Hono<ApiEnv>();
internalBilling.post('/payments/:id/recheck', async (c) => {
  const secret = env().WORKER_SECRET;
  const given = c.req.header('authorization')?.replace(/^Bearer /, '') ?? '';
  const h = (v: string) => createHash('sha256').update(v).digest();
  if (!secret || !timingSafeEqual(h(given), h(secret))) return c.text('Interdit', 403);
  const id = z.uuid().safeParse(c.req.param('id'));
  if (!id.success) return c.text('Introuvable', 404);
  const pay = await getDb().db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.kpay_payment', ${id.data}, true), set_config('app.agency_id', ${NO_AGENCY}, true), set_config('app.actor_id', ${NO_AGENCY}, true)`);
    return (await tx.select({ id: p.id, provider: p.provider, kpayId: p.kpayId, status: p.status }).from(p).where(eq(p.id, id.data)))[0];
  });
  if (!pay) return c.text('Introuvable', 404);
  if (pay.status === 'pending') await recheck(pay);
  return c.text('OK');
});
