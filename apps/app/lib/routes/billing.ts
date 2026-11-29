import { checkPhone, DURATIONS, planPrice, PLANS, uuidv7, type Duration } from '@koeda/core';
import { schema } from '@koeda/db';
import { and, eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import { logActivity } from '../activity';
import { applyKpayStatus, billingCurrency, methodsOf, priceList, providerOf } from '../billing';
import { env, hasKpay } from '../env';
import { fail, parseBody, requireMember, type ApiEnv } from '../http';
import { getPayment, initPayment, isFinal, validSignature } from '../kpay';
import { inAgency } from '../membership';

/** Abonnement (CDC § 8.15) : propriétaire seulement ; montant toujours recalculé ici. */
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
      method: z.enum(['orange', 'mtn', 'card']),
      phone: z.string().max(32).optional(),
      clientRequestId: z.uuid(),
    }),
  );
  if ('error' in b) return b.error;
  const r = await owner(c);
  if ('error' in r) return r.error;
  if (!hasKpay(env())) return fail(c, 503, 'kpay_unavailable', 'Paiement momentanément indisponible.');
  const a = r.m.agency;
  const d = b.data;
  if (!methodsOf(a.countryCode).includes(d.method)) return fail(c, 400, 'invalid_body', 'Moyen indisponible.', { field: 'method' });
  const phone = d.method === 'card' ? null : checkPhone(d.phone ?? '', a.countryCode);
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
  const res = await initPayment(
    d.method === 'card'
      ? { amount, currency, externalId: id, description, paymentMethod: 'CARD', returnUrl: `${env().BETTER_AUTH_URL}/paiement/retour?payment=${id}` }
      : { amount, currency, externalId: id, description, provider: providerOf(a.countryCode, d.method)!, phoneNumber: phone!.ok ? phone!.e164.slice(1) : '' },
  );
  const tx = res.ok ? res.tx : null;
  await inAgency(a.id, r.session.user.id, (t) =>
    t
      .update(p)
      .set(tx ? { status: 'pending', kpayId: tx.id, kpayReference: tx.reference } : { status: 'failed', failure: res.ok ? null : res.message.slice(0, 200) })
      .where(eq(p.id, id)),
  );
  if (!res.ok) {
    console.error(JSON.stringify({ level: 'error', ref: c.get('requestId'), message: 'initiation KPay refusée', status: res.status }));
    return fail(c, res.status === 400 ? 400 : 502, 'kpay_refused', 'Le paiement n’a pas pu démarrer.', { reason: res.message.slice(0, 120) });
  }
  return c.json({ id, status: 'pending', paymentUrl: tx?.paymentUrl ?? null }, 201);
});

/** Suivi d'un paiement : relit KPay au plus toutes les 5 s tant qu'il n'est pas terminé. */
billing.get('/payments/:id', async (c) => {
  const r = await owner(c);
  if ('error' in r) return r.error;
  const id = z.uuid().safeParse(c.req.param('id'));
  if (!id.success) return fail(c, 404, 'not_found', 'Paiement introuvable.');
  const read = () => inAgency(r.m.agency.id, r.session.user.id, async (tx) => (await tx.select().from(p).where(eq(p.id, id.data)))[0]);
  let pay = await read();
  if (!pay) return fail(c, 404, 'not_found', 'Paiement introuvable.');
  if (pay.status === 'pending' && pay.kpayId && hasKpay(env()) && (!pay.checkedAt || Date.now() - +pay.checkedAt > 5000)) {
    const res = await getPayment(pay.kpayId);
    if (res.ok) {
      await applyKpayStatus(pay.id, res.tx);
      pay = (await read())!;
    }
  }
  return c.json({ status: pay.status, failure: pay.failure });
});

/** Webhook KPay : signature vérifiée sur le corps brut, puis statut relu chez KPay avant toute écriture. */
export const kpayWebhook = new Hono<ApiEnv>();
kpayWebhook.post('/webhook', async (c) => {
  if (!hasKpay(env())) return c.text('Indisponible', 503);
  const raw = await c.req.text();
  if (!validSignature(raw, c.req.header('x-kpay-signature'))) return c.text('Signature invalide', 401);
  const event = z.object({ paymentId: z.string().max(100), externalId: z.string().max(100), status: z.string().max(20) }).safeParse(JSON.parse(raw || '{}'));
  if (!event.success || !z.uuid().safeParse(event.data.externalId).success) return c.text('OK'); // pas un paiement d'abonnement
  if (!isFinal(event.data.status)) return c.text('OK');
  const res = await getPayment(event.data.paymentId);
  if (!res.ok) return c.text('Relecture impossible', 503); // KPay réessaiera
  await applyKpayStatus(event.data.externalId, res.tx);
  return c.text('OK');
});
