import { sql } from 'drizzle-orm';
import { bigint, char, check, date, index, integer, jsonb, primaryKey, smallint, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { agencies, app } from './app.ts';
import { user } from './auth.ts';
import { ref } from './ref.ts';

// Abonnements KPay (CDC § 8.15) et parrainage (§ 8.16). Statut calculé par dates dans @koeda/core.

const plan = (name: string) => text(name).$type<'essentiel' | 'pro' | 'business'>();
const planCheck = (c: unknown) => sql`${c} in ('essentiel', 'pro', 'business')`;
const ts = (name: string) => timestamp(name, { withTimezone: true });
const agencyId = () =>
  uuid('agency_id')
    .notNull()
    .references(() => agencies.id, { onDelete: 'cascade' });

/** Prix mensuel par formule et devise, historisé (le prix en vigueur au moment du paiement s'applique). */
export const planPrices = ref.table(
  'plan_prices',
  {
    plan: plan('plan').notNull(),
    currencyCode: char('currency_code', { length: 3 }).notNull(),
    monthly: bigint('monthly', { mode: 'number' }).notNull(),
    validFrom: date('valid_from').notNull(),
  },
  (t) => [primaryKey({ columns: [t.plan, t.currencyCode, t.validFrom] }), check('plan_prices_plan', planCheck(t.plan)), check('plan_prices_monthly', sql`${t.monthly} > 0`)],
);

/** Une ligne par agence ; essai de 14 jours à la création. */
export const subscriptions = app.table(
  'subscriptions',
  {
    agencyId: agencyId().primaryKey(),
    plan: plan('plan').notNull(),
    trialEndsAt: ts('trial_ends_at').notNull(),
    paidUntil: ts('paid_until'),
    lastMonths: smallint('last_months'),
    nextPlan: plan('next_plan'),
    nextPlanAt: ts('next_plan_at'),
    updatedAt: ts('updated_at').notNull().defaultNow(),
  },
  (t) => [check('subscriptions_plan', planCheck(t.plan)), check('subscriptions_next_plan', sql`${t.nextPlan} is null or ${planCheck(t.nextPlan)}`)],
);

/** Historique de l'abonnement, en ajout seulement. */
export const subscriptionEvents = app.table(
  'subscription_events',
  {
    id: uuid('id').primaryKey(),
    agencyId: agencyId(),
    kind: text('kind').$type<'trial_started' | 'paid' | 'days_offered'>().notNull(),
    plan: plan('plan'),
    days: integer('days'),
    paymentId: uuid('payment_id'),
    reason: text('reason'),
    createdBy: uuid('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: ts('created_at').notNull().defaultNow(),
  },
  (t) => [index('subscription_events_agency').on(t.agencyId, t.createdAt), check('subscription_events_kind', sql`${t.kind} in ('trial_started', 'paid', 'days_offered')`)],
);

/**
 * Paiement d'abonnement : KPay en priorité, SasPay en relais (décision du 30/11). `id` sert de référence chez le prestataire ;
 * le statut ne vient que du prestataire (webhook signé puis relecture). `kpay_id` et `kpay_reference` portent l'identifiant
 * et la référence du prestataire retenu, quel qu'il soit.
 */
export const subscriptionPayments = app.table(
  'subscription_payments',
  {
    id: uuid('id').primaryKey(),
    agencyId: uuid('agency_id').references(() => agencies.id, { onDelete: 'set null' }), // conservé après suppression de l'agence (DATABASE.md § 7)
    plan: plan('plan').notNull(),
    months: smallint('months').notNull(),
    amount: bigint('amount', { mode: 'number' }).notNull(),
    currencyCode: char('currency_code', { length: 3 }).notNull(),
    method: text('method').$type<'orange' | 'mtn' | 'card' | 'checkout'>().notNull(), // checkout : choisi sur la page du prestataire
    provider: text('provider').$type<'kpay' | 'saspay'>().notNull().default('kpay'),
    phone: text('phone'),
    status: text('status').$type<'initiated' | 'pending' | 'succeeded' | 'failed' | 'cancelled'>().notNull().default('initiated'),
    kpayId: text('kpay_id'),
    kpayReference: text('kpay_reference'),
    failure: text('failure'),
    checkedAt: ts('checked_at'),
    confirmedAt: ts('confirmed_at'),
    clientRequestId: uuid('client_request_id').notNull(),
    createdBy: uuid('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: ts('created_at').notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('subscription_payments_request').on(t.agencyId, t.clientRequestId),
    uniqueIndex('subscription_payments_kpay').on(t.kpayReference),
    index('subscription_payments_agency').on(t.agencyId, t.createdAt),
    check('subscription_payments_plan', planCheck(t.plan)),
    check('subscription_payments_months', sql`${t.months} in (1, 3, 6, 12)`),
    check('subscription_payments_amount', sql`${t.amount} > 0`),
    check('subscription_payments_method', sql`${t.method} in ('orange', 'mtn', 'card', 'checkout')`),
    check('subscription_payments_provider', sql`${t.provider} in ('kpay', 'saspay')`),
    check('subscription_payments_status', sql`${t.status} in ('initiated', 'pending', 'succeeded', 'failed', 'cancelled')`),
  ],
);

/** Facture : instantané immuable, numérotation continue ; le PDF est produit dans le navigateur. */
export const invoices = app.table(
  'invoices',
  {
    id: uuid('id').primaryKey(),
    agencyId: uuid('agency_id').references(() => agencies.id, { onDelete: 'set null' }), // conservée après suppression de l'agence
    paymentId: uuid('payment_id').references(() => subscriptionPayments.id, { onDelete: 'set null' }),
    number: text('number').notNull(),
    snapshot: jsonb('snapshot').notNull(),
    createdAt: ts('created_at').notNull().defaultNow(),
  },
  (t) => [uniqueIndex('invoices_payment').on(t.paymentId), uniqueIndex('invoices_number').on(t.number)],
);

/** Compteur global des factures, par année (verrou de ligne : aucun trou). */
export const invoiceCounters = app.table('invoice_counters', {
  year: smallint('year').primaryKey(),
  last: integer('last').notNull(),
});

export const referralCodes = app.table('referral_codes', {
  agencyId: agencyId().primaryKey(),
  code: text('code').notNull().unique(),
});

/** Filleule : +7 jours d'essai à l'inscription ; marraine : +14 jours au premier paiement confirmé. */
export const referrals = app.table(
  'referrals',
  {
    id: uuid('id').primaryKey(),
    referrerAgencyId: uuid('referrer_agency_id')
      .notNull()
      .references(() => agencies.id, { onDelete: 'cascade' }),
    referredAgencyId: uuid('referred_agency_id')
      .notNull()
      .references(() => agencies.id, { onDelete: 'cascade' }),
    daysEarned: integer('days_earned'),
    rewardedAt: ts('rewarded_at'),
    createdAt: ts('created_at').notNull().defaultNow(),
  },
  (t) => [uniqueIndex('referrals_referred').on(t.referredAgencyId), index('referrals_referrer').on(t.referrerAgencyId), check('referrals_self', sql`${t.referrerAgencyId} <> ${t.referredAgencyId}`)],
);
