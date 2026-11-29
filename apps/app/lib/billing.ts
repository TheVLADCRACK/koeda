import {
  addDays,
  applyPayment,
  invoiceNumber,
  PLAN_LIMITS,
  PLANS,
  REFERRED_BONUS_DAYS,
  referralCode,
  referralDays,
  subscriptionState,
  TRIAL_DAYS,
  uuidv7,
  type Duration,
  type Plan,
  type Subscription,
} from '@koeda/core';
import { NO_AGENCY, schema, withRls, type Tx } from '@koeda/db';
import { and, desc, eq, gt, inArray, isNull, lte, sql } from 'drizzle-orm';
import { getDb } from './db';
import type { KpayTransaction } from './kpay';
import { membersWith, notify } from './notify';
import { notifyAgency } from './realtime';

const s = schema.subscriptions;
const withAgency = <T>(agencyId: string, actorId: string, fn: (tx: Tx) => Promise<T>) => withRls(getDb().db, { agencyId, actorId }, fn);
const DAY = 86_400_000;

/** Prix facturés en FCFA : XAF ou XOF selon le pays, XAF ailleurs (KPay convertit pour la carte). */
export const billingCurrency = (agencyCurrency: string) => (agencyCurrency === 'XOF' ? 'XOF' : 'XAF');

/** Opérateurs Mobile Money proposés par pays (codes KPay) ; ailleurs, carte seulement. */
const PROVIDERS: Record<string, Partial<Record<'orange' | 'mtn', string>>> = {
  CM: { orange: 'ORANGE_CMR', mtn: 'MTN_MOMO_CMR' },
  CI: { orange: 'ORANGE_CIV', mtn: 'MTN_MOMO_CIV' },
  SN: { orange: 'ORANGE_SEN' },
  BJ: { mtn: 'MTN_MOMO_BEN' },
  CG: { mtn: 'MTN_MOMO_COG' },
};
export const providerOf = (country: string, method: string) => PROVIDERS[country]?.[method as 'orange' | 'mtn'];
export const methodsOf = (country: string) => [...(Object.keys(PROVIDERS[country] ?? {}) as ('orange' | 'mtn')[]), 'card' as const];

const toCore = (r: typeof s.$inferSelect): Subscription => ({
  plan: r.plan,
  trialEndsAt: +r.trialEndsAt,
  paidUntil: r.paidUntil ? +r.paidUntil : null,
  lastMonths: r.lastMonths,
  nextPlan: r.nextPlan,
  nextPlanAt: r.nextPlanAt ? +r.nextPlanAt : null,
});
const fromCore = (c: Subscription) => ({
  plan: c.plan,
  trialEndsAt: new Date(c.trialEndsAt),
  paidUntil: c.paidUntil === null ? null : new Date(c.paidUntil),
  lastMonths: c.lastMonths,
  nextPlan: c.nextPlan,
  nextPlanAt: c.nextPlanAt === null ? null : new Date(c.nextPlanAt),
  updatedAt: new Date(),
});

/** Abonnement de l'agence ; essai Pro de 14 jours créé au premier accès (agences existantes comprises). */
export async function ensureSubscription(tx: Tx, agencyId: string, bonusDays = 0) {
  const [row] = await tx.select().from(s).where(eq(s.agencyId, agencyId)).for('update');
  if (row) return toCore(row);
  const days = TRIAL_DAYS + bonusDays;
  const [created] = await tx
    .insert(s)
    .values({ agencyId, plan: 'pro', trialEndsAt: new Date(Date.now() + days * DAY) })
    .onConflictDoNothing()
    .returning();
  if (!created) return ensureSubscription(tx, agencyId);
  await tx.insert(schema.subscriptionEvents).values({ id: uuidv7(), agencyId, kind: 'trial_started', plan: 'pro', days });
  return toCore(created);
}

/** Lecture sans verrou (chaque page) ; création de l'essai si absent. */
export async function readSubscription(tx: Tx, agencyId: string) {
  const [row] = await tx.select().from(s).where(eq(s.agencyId, agencyId));
  return row ? toCore(row) : ensureSubscription(tx, agencyId);
}

/** Prix mensuels en vigueur aujourd'hui pour une devise. */
export async function priceList(currency: string): Promise<Record<Plan, number>> {
  const p = schema.planPrices;
  const rows = await getDb()
    .db.selectDistinctOn([p.plan], { plan: p.plan, monthly: p.monthly })
    .from(p)
    .where(and(eq(p.currencyCode, currency), lte(p.validFrom, sql`current_date`)))
    .orderBy(p.plan, desc(p.validFrom));
  const list = Object.fromEntries(rows.map((r) => [r.plan, r.monthly])) as Record<Plan, number>;
  if (PLANS.some((plan) => !list[plan])) throw new Error(`Prix manquants pour ${currency}`);
  return list;
}

/** Limite de la formule atteinte ? Livreurs non supprimés ; utilisateurs + invitations en attente. */
export async function limitReached(tx: Tx, agencyId: string, kind: 'drivers' | 'users') {
  const max = PLAN_LIMITS[subscriptionState(await ensureSubscription(tx, agencyId), Date.now()).plan][kind];
  if (max === null) return false;
  const count = async (q: Promise<{ n: number }[]>) => (await q)[0]?.n ?? 0;
  const n = sql<number>`count(*)::int`;
  const used =
    kind === 'drivers'
      ? await count(tx.select({ n }).from(schema.drivers).where(and(eq(schema.drivers.agencyId, agencyId), inArray(schema.drivers.status, ['pending', 'active']))))
      : (await count(tx.select({ n }).from(schema.members).where(eq(schema.members.agencyId, agencyId)))) +
        (await count(
          tx
            .select({ n })
            .from(schema.invitations)
            .where(and(eq(schema.invitations.agencyId, agencyId), isNull(schema.invitations.acceptedAt), isNull(schema.invitations.revokedAt), gt(schema.invitations.expiresAt, new Date()))),
        ));
  return used >= max;
}

/** Code de parrainage de l'agence, créé au premier affichage. */
export async function ensureReferralCode(tx: Tx, agencyId: string): Promise<string> {
  const c = schema.referralCodes;
  const [row] = await tx.select({ code: c.code }).from(c).where(eq(c.agencyId, agencyId));
  if (row) return row.code;
  const [created] = await tx.insert(c).values({ agencyId, code: referralCode(crypto.getRandomValues(new Uint8Array(7))) }).onConflictDoNothing().returning({ code: c.code });
  return created?.code ?? ensureReferralCode(tx, agencyId);
}

/**
 * À la création d'une agence (même transaction) : essai, et parrainage si le code est valide.
 * Auto-parrainage refusé : même e-mail, téléphone ou WhatsApp que le propriétaire de l'agence marraine.
 */
export async function startSubscription(tx: Tx, agencyId: string, ownerId: string, code: string | undefined) {
  let referrer: string | undefined;
  if (code && /^[A-Z0-9]{7}$/.test(code)) {
    await tx.execute(sql`select set_config('app.ref_code', ${code}, true)`);
    const [r] = await tx.select({ agencyId: schema.referralCodes.agencyId }).from(schema.referralCodes).where(eq(schema.referralCodes.code, code));
    await tx.execute(sql`select set_config('app.ref_code', '', true)`);
    if (r && r.agencyId !== agencyId && !(await sameOwner(tx, r.agencyId, agencyId, ownerId))) referrer = r.agencyId;
  }
  await ensureSubscription(tx, agencyId, referrer ? REFERRED_BONUS_DAYS : 0);
  if (referrer) await tx.insert(schema.referrals).values({ id: uuidv7(), referrerAgencyId: referrer, referredAgencyId: agencyId });
}

/** Les deux propriétaires partagent-ils un e-mail, un téléphone ou un WhatsApp ? */
async function sameOwner(tx: Tx, referrerAgency: string, newAgency: string, ownerId: string) {
  const u = schema.user;
  await tx.execute(sql`select set_config('app.agency_id', ${referrerAgency}, true)`);
  const [owner] = await tx.select({ userId: schema.members.userId }).from(schema.members).where(and(eq(schema.members.agencyId, referrerAgency), eq(schema.members.isOwner, true)));
  await tx.execute(sql`select set_config('app.agency_id', ${newAgency}, true)`);
  if (!owner) return true;
  const people = await tx.select({ email: u.email, phone: u.phone, whatsapp: u.whatsapp }).from(u).where(inArray(u.id, [owner.userId, ownerId]));
  const [a, b] = people;
  if (!a || !b) return true;
  const ids = (x: typeof a) => [x.phone, x.whatsapp].filter(Boolean);
  return a.email.toLowerCase() === b.email.toLowerCase() || ids(a).some((v) => ids(b).includes(v));
}

/**
 * Applique le statut relu chez KPay (jamais celui du navigateur). Rejouable sans double effet :
 * le paiement est verrouillé et ne change qu'une fois d'état final.
 */
export async function applyKpayStatus(paymentId: string, tx: KpayTransaction) {
  const p = schema.subscriptionPayments;
  return getDb().db.transaction(async (db) => {
    await db.execute(sql`select set_config('app.kpay_payment', ${paymentId}, true), set_config('app.agency_id', ${NO_AGENCY}, true), set_config('app.actor_id', ${NO_AGENCY}, true)`);
    const [pay] = await db.select().from(p).where(eq(p.id, paymentId)).for('update');
    if (!pay || pay.status === 'succeeded' || pay.status === 'failed' || pay.status === 'cancelled') return pay?.status ?? null;
    await db.execute(sql`select set_config('app.agency_id', ${pay.agencyId}, true)`);
    const now = new Date();
    const mismatch = tx.externalId !== pay.id || ((!tx.currency || tx.currency === pay.currencyCode) && tx.amount !== pay.amount);
    if (tx.status === 'COMPLETED' && mismatch) {
      console.error(JSON.stringify({ level: 'error', message: 'paiement KPay incohérent', paymentId, reference: tx.reference }));
      await db.update(p).set({ status: 'failed', failure: 'mismatch', checkedAt: now }).where(eq(p.id, pay.id));
      return 'failed';
    }
    if (tx.status !== 'COMPLETED') {
      const status = tx.status === 'FAILED' ? 'failed' : tx.status === 'CANCELLED' ? 'cancelled' : 'pending';
      await db.update(p).set({ status, failure: tx.failureReason?.slice(0, 200) ?? null, checkedAt: now, kpayReference: tx.reference ?? pay.kpayReference }).where(eq(p.id, pay.id));
      if (status !== 'pending') {
        await notifyAgency(db, pay.agencyId, { kind: 'billing', event: status, actor: null });
        await notify(db, pay.agencyId, await membersWith(db, pay.agencyId, 'owner'), 'subscription_failed', { plan: pay.plan }, '/settings/billing');
      }
      return status;
    }

    await db.update(p).set({ status: 'succeeded', confirmedAt: now, checkedAt: now, failure: null }).where(eq(p.id, pay.id));
    const before = await ensureSubscription(db, pay.agencyId);
    const after = applyPayment(before, { plan: pay.plan, months: pay.months as Duration, prices: await priceList(pay.currencyCode) }, +now);
    await db.update(s).set(fromCore(after)).where(eq(s.agencyId, pay.agencyId));
    await db.insert(schema.subscriptionEvents).values({ id: uuidv7(), agencyId: pay.agencyId, kind: 'paid', plan: pay.plan, paymentId: pay.id, createdBy: pay.createdBy });

    const year = now.getUTCFullYear();
    const [counter] = await db
      .insert(schema.invoiceCounters)
      .values({ year, last: 1 })
      .onConflictDoUpdate({ target: schema.invoiceCounters.year, set: { last: sql`${schema.invoiceCounters.last} + 1` } })
      .returning();
    const [agency] = await db.select().from(schema.agencies).where(eq(schema.agencies.id, pay.agencyId));
    await db.insert(schema.invoices).values({
      id: uuidv7(),
      agencyId: pay.agencyId,
      paymentId: pay.id,
      number: invoiceNumber(year, counter!.last),
      snapshot: {
        agency: { name: agency!.name, city: agency!.city, country: agency!.countryCode },
        plan: pay.plan,
        months: pay.months,
        amount: pay.amount,
        currency: pay.currencyCode,
        method: pay.method,
        reference: tx.reference,
        paidAt: now.toISOString(),
        until: new Date(after.paidUntil!).toISOString(),
      },
    });
    await notifyAgency(db, pay.agencyId, { kind: 'billing', event: 'succeeded', actor: null });
    await notify(db, pay.agencyId, await membersWith(db, pay.agencyId, 'owner'), 'subscription_paid', { plan: pay.plan, until: new Date(after.paidUntil!).toISOString().slice(0, 10) }, '/settings/billing');
    await rewardReferrer(db, pay.agencyId);
    return 'succeeded';
  });
}

/** Premier paiement confirmé d'une filleule : +14 jours à la marraine, dans la limite de 365 jours par an. */
async function rewardReferrer(db: Tx, referredAgency: string) {
  const r = schema.referrals;
  const [ref] = await db.select().from(r).where(and(eq(r.referredAgencyId, referredAgency), isNull(r.rewardedAt))).for('update');
  if (!ref) return;
  await db.execute(sql`select set_config('app.agency_id', ${ref.referrerAgencyId}, true)`);
  const yearStart = new Date(Date.UTC(new Date().getUTCFullYear(), 0, 1));
  const [{ earned } = { earned: 0 }] = await db
    .select({ earned: sql<number>`coalesce(sum(${r.daysEarned}), 0)::int` })
    .from(r)
    .where(and(eq(r.referrerAgencyId, ref.referrerAgencyId), gt(r.rewardedAt, yearStart)));
  const days = referralDays(earned);
  await db.update(r).set({ rewardedAt: new Date(), daysEarned: days }).where(eq(r.id, ref.id));
  if (!days) return;
  const sub = await ensureSubscription(db, ref.referrerAgencyId);
  await db.update(s).set(fromCore(addDays(sub, days, Date.now()))).where(eq(s.agencyId, ref.referrerAgencyId));
  await db.insert(schema.subscriptionEvents).values({ id: uuidv7(), agencyId: ref.referrerAgencyId, kind: 'days_offered', days, reason: 'referral' });
  await notifyAgency(db, ref.referrerAgencyId, { kind: 'billing', event: 'referral', actor: null });
}

export type BillingPayment = {
  id: string;
  at: string;
  plan: Plan;
  months: number;
  amount: number;
  method: string;
  status: string;
  invoice: { number: string; snapshot: InvoiceSnapshot } | null;
};
export type InvoiceSnapshot = { agency: { name: string; city: string }; plan: Plan; months: number; amount: number; currency: string; method: string; reference: string; paidAt: string; until: string };

/** Données de la page Abonnement (A-38) : une transaction, requêtes indexées. */
export async function loadBilling(agency: { id: string; countryCode: string; currencyCode: string }, userId: string) {
  const currency = billingCurrency(agency.currencyCode);
  const prices = await priceList(currency);
  const n = sql<number>`count(*)::int`;
  const data = await withAgency(agency.id, userId, async (tx) => {
    const sub = await readSubscription(tx, agency.id);
    const code = await ensureReferralCode(tx, agency.id);
    const p = schema.subscriptionPayments;
    const payments = await tx
      .select({ id: p.id, at: p.createdAt, plan: p.plan, months: p.months, amount: p.amount, method: p.method, status: p.status, number: schema.invoices.number, snapshot: schema.invoices.snapshot })
      .from(p)
      .leftJoin(schema.invoices, eq(schema.invoices.paymentId, p.id))
      .where(eq(p.agencyId, agency.id))
      .orderBy(desc(p.createdAt))
      .limit(24);
    const r = schema.referrals;
    const [ref] = await tx
      .select({ signed: n, paid: sql<number>`count(${r.rewardedAt})::int`, days: sql<number>`coalesce(sum(${r.daysEarned}), 0)::int` })
      .from(r)
      .where(eq(r.referrerAgencyId, agency.id));
    const [drivers] = await tx.select({ n }).from(schema.drivers).where(and(eq(schema.drivers.agencyId, agency.id), inArray(schema.drivers.status, ['pending', 'active'])));
    const [users] = await tx.select({ n }).from(schema.members).where(eq(schema.members.agencyId, agency.id));
    return { sub, code, payments, ref: ref!, usage: { drivers: drivers?.n ?? 0, users: users?.n ?? 0 } };
  });
  const [owner] = await getDb().db.select({ phone: schema.user.phone }).from(schema.user).where(eq(schema.user.id, userId));
  return {
    state: subscriptionState(data.sub, Date.now()),
    nextPlan: data.sub.nextPlan,
    prices,
    currency,
    methods: methodsOf(agency.countryCode),
    phone: owner?.phone ?? '',
    code: data.code,
    referral: data.ref,
    usage: data.usage,
    payments: data.payments.map(
      (x): BillingPayment => ({ ...x, at: x.at.toISOString(), invoice: x.number ? { number: x.number, snapshot: x.snapshot as InvoiceSnapshot } : null }),
    ),
  };
}
export type BillingData = Awaited<ReturnType<typeof loadBilling>>;

/** État affiché par la coque (menu, bandeau, blocage), calculé à la requête. */
export async function shellSubscription(m: { subscription: Subscription; agency: { currencyCode: string } }) {
  const state = subscriptionState(m.subscription, Date.now());
  const currency = billingCurrency(m.agency.currencyCode);
  return { state, trial: m.subscription.paidUntil === null, currency, prices: state.status === 'blocked' ? await priceList(currency) : null };
}
