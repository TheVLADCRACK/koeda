// Abonnement (CDC § 8.15.5) et parrainage (§ 8.16) : règles pures, dates en millisecondes.

export const PLANS = ['essentiel', 'pro', 'business'] as const;
export type Plan = (typeof PLANS)[number];
export const DURATIONS = [1, 3, 6, 12] as const;
export type Duration = (typeof DURATIONS)[number];

const DAY = 86_400_000;
const MONTH = 30 * DAY; // un mois = 30 jours
export const TRIAL_DAYS = 14;
export const REFERRED_BONUS_DAYS = 7;
export const REFERRER_DAYS = 14;
export const REFERRAL_CAP_DAYS = 365; // par an et par agence
const GRACE_DAYS = 7;

/** Limites (null = illimité). */
export const PLAN_LIMITS: Record<Plan, { drivers: number | null; users: number | null; partners: number | null }> = {
  essentiel: { drivers: 3, users: 1, partners: 3 }, // partners : comptes partenaires connectés
  pro: { drivers: 12, users: 5, partners: null },
  business: { drivers: null, users: null, partners: null },
};
export const planRank = (p: Plan) => PLANS.indexOf(p);

/** Prix d'une durée : −20 % sur 12 mois, arrondi à l'unité. */
export const planPrice = (monthly: number, months: Duration) => (months === 12 ? Math.round(monthly * 12 * 0.8) : monthly * months);

export interface Subscription {
  plan: Plan;
  trialEndsAt: number;
  paidUntil: number | null;
  lastMonths: number | null;
  nextPlan: Plan | null; // formule inférieure, en vigueur à partir de nextPlanAt
  nextPlanAt: number | null;
}

export type SubscriptionStatus = 'trial' | 'active' | 'grace' | 'blocked';

/** Statut calculé à partir des dates (aucune tâche planifiée) ; rappel J-7 (J-14 sur plusieurs mois), J0 à J+7. */
export function subscriptionState(s: Subscription, now: number) {
  const plan = s.nextPlan && s.nextPlanAt !== null && now >= s.nextPlanAt ? s.nextPlan : s.plan;
  const endsAt = s.paidUntil ?? s.trialEndsAt;
  const daysLeft = Math.ceil((endsAt - now) / DAY);
  const status: SubscriptionStatus = now < endsAt ? (s.paidUntil === null ? 'trial' : 'active') : now < endsAt + GRACE_DAYS * DAY ? 'grace' : 'blocked';
  const lead = (s.lastMonths ?? 1) > 1 ? 14 : 7;
  const reminder = status === 'grace' ? 'expired' : daysLeft <= lead && status !== 'blocked' ? 'soon' : null;
  return { plan, status, endsAt, daysLeft, reminder, graceEndsAt: endsAt + GRACE_DAYS * DAY } as const;
}

/**
 * Effet d'un paiement confirmé. Renouvellement anticipé : les jours restants s'ajoutent ;
 * formule supérieure : immédiate, jours restants convertis au prorata des prix ; inférieure : à l'échéance.
 */
export function applyPayment(s: Subscription, p: { plan: Plan; months: Duration; prices: Record<Plan, number> }, now: number): Subscription {
  const cur = subscriptionState(s, now);
  const add = p.months * MONTH;
  const base = { ...s, lastMonths: p.months, nextPlan: null, nextPlanAt: null };
  if (cur.status === 'grace' || cur.status === 'blocked') return { ...base, plan: p.plan, paidUntil: now + add };
  if (cur.status === 'trial' || p.plan === cur.plan) return { ...base, plan: p.plan, paidUntil: Math.max(now, cur.endsAt) + add };
  if (planRank(p.plan) > planRank(cur.plan)) {
    const left = (cur.endsAt - now) * (p.prices[cur.plan] / p.prices[p.plan]);
    return { ...base, plan: p.plan, paidUntil: now + Math.floor(left) + add };
  }
  return { ...base, plan: cur.plan, paidUntil: cur.endsAt + add, nextPlan: p.plan, nextPlanAt: cur.endsAt };
}

/** Jours offerts (parrainage, console) : ajoutés depuis l'échéance, ou depuis maintenant si elle est passée. */
export function addDays(s: Subscription, days: number, now: number): Subscription {
  const shift = (end: number) => Math.max(now, end) + days * DAY;
  return s.paidUntil === null ? { ...s, trialEndsAt: shift(s.trialEndsAt) } : { ...s, paidUntil: shift(s.paidUntil) };
}

/** Jours de parrainage accordables sans dépasser le plafond annuel. */
export const referralDays = (earnedThisYear: number) => Math.max(0, Math.min(REFERRER_DAYS, REFERRAL_CAP_DAYS - earnedThisYear));

/** Numéro de facture continu : 2026-0148. */
export const invoiceNumber = (year: number, n: number) => `${year}-${String(n).padStart(4, '0')}`;

/** Code de parrainage : 7 caractères sans ambiguïté (ni 0/O ni 1/I). */
export function referralCode(random: Uint8Array) {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from(random.slice(0, 7), (b) => abc[b % abc.length]).join('');
}
