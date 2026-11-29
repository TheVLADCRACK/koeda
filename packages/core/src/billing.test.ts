import { describe, expect, it } from 'vitest';
import { addDays, applyPayment, invoiceNumber, planPrice, referralCode, referralDays, subscriptionState, type Subscription } from './billing.ts';

const DAY = 86_400_000;
const now = Date.UTC(2026, 10, 21);
const prices = { essentiel: 9900, pro: 19900, business: 39900 };
const sub = (o: Partial<Subscription> = {}): Subscription => ({ plan: 'pro', trialEndsAt: now + 9 * DAY, paidUntil: null, lastMonths: null, nextPlan: null, nextPlanAt: null, ...o });

describe('abonnement', () => {
  it('prix : −20 % sur 12 mois', () => {
    expect(planPrice(19900, 12)).toBe(191040);
    expect(planPrice(19900, 3)).toBe(59700);
  });

  it('statuts et rappels calculés par dates', () => {
    expect(subscriptionState(sub(), now)).toMatchObject({ status: 'trial', daysLeft: 9, reminder: null });
    expect(subscriptionState(sub({ trialEndsAt: now + 7 * DAY }), now).reminder).toBe('soon');
    expect(subscriptionState(sub({ paidUntil: now + 10 * DAY, lastMonths: 12 }), now)).toMatchObject({ status: 'active', reminder: 'soon' });
    expect(subscriptionState(sub({ paidUntil: now - DAY }), now)).toMatchObject({ status: 'grace', reminder: 'expired' });
    expect(subscriptionState(sub({ paidUntil: now - 7 * DAY }), now)).toMatchObject({ status: 'blocked', reminder: null });
  });

  it('renouvellement anticipé : 30 jours payés avec 10 restants donnent 40 jours', () => {
    const s = applyPayment(sub({ paidUntil: now + 10 * DAY, lastMonths: 1 }), { plan: 'pro', months: 1, prices }, now);
    expect((s.paidUntil! - now) / DAY).toBe(40);
  });

  it('essai : les jours restants s’ajoutent ; expiré : repart de maintenant', () => {
    expect((applyPayment(sub(), { plan: 'essentiel', months: 1, prices }, now).paidUntil! - now) / DAY).toBe(39);
    expect((applyPayment(sub({ paidUntil: now - 3 * DAY }), { plan: 'pro', months: 1, prices }, now).paidUntil! - now) / DAY).toBe(30);
  });

  it('formule supérieure immédiate au prorata ; inférieure à l’échéance', () => {
    const up = applyPayment(sub({ plan: 'essentiel', paidUntil: now + 20 * DAY }), { plan: 'business', months: 1, prices }, now);
    expect(up.plan).toBe('business');
    expect(Math.round((up.paidUntil! - now) / DAY)).toBe(35); // 20 j × 9 900 / 39 900 ≈ 5 j + 30 j
    const down = applyPayment(sub({ plan: 'business', paidUntil: now + 20 * DAY }), { plan: 'pro', months: 1, prices }, now);
    expect(down).toMatchObject({ plan: 'business', nextPlan: 'pro', nextPlanAt: now + 20 * DAY, paidUntil: now + 50 * DAY });
    expect(subscriptionState(down, now + 21 * DAY).plan).toBe('pro');
  });

  it('jours offerts depuis l’échéance ou depuis maintenant', () => {
    expect(addDays(sub(), 7, now).trialEndsAt).toBe(now + 16 * DAY);
    expect(addDays(sub({ paidUntil: now - 30 * DAY }), 14, now).paidUntil).toBe(now + 14 * DAY);
  });

  it('parrainage plafonné, numéros et codes', () => {
    expect(referralDays(0)).toBe(14);
    expect(referralDays(360)).toBe(5);
    expect(referralDays(365)).toBe(0);
    expect(invoiceNumber(2026, 148)).toBe('2026-0148');
    expect(referralCode(new Uint8Array([0, 1, 2, 3, 4, 5, 31, 9]))).toBe('ABCDEF9');
  });
});
