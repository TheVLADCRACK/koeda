import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { kpayResult } from './kpay';
import { isOutage } from './payment-router';
import { routeKey } from './route-stats';
import { saspayResult, validWebhook } from './saspay';

const pay = { id: '01a1fdea-2ea0-7444-b9db-ebcdc185e4d6', amount: 19900, currencyCode: 'XAF' };

describe('paiements KPay et SasPay', () => {
  it('ne bascule vers SasPay que sur une panne, jamais sur un refus', () => {
    expect([0, 429, 500, 503].map(isOutage)).toEqual([true, true, true, true]);
    expect([400, 401, 403, 422].map(isOutage)).toEqual([false, false, false, false]);
  });

  it('refuse un paiement KPay terminé avec un autre montant ou un autre identifiant', () => {
    const tx = { id: 'k1', reference: 'KP-1', status: 'COMPLETED' as const, amount: 19900, currency: 'XAF', externalId: pay.id };
    expect(kpayResult(pay, tx).status).toBe('succeeded');
    expect(kpayResult(pay, { ...tx, amount: 100 })).toMatchObject({ status: 'failed', failure: 'mismatch' });
    expect(kpayResult(pay, { ...tx, externalId: 'autre' })).toMatchObject({ status: 'failed', failure: 'mismatch' });
  });

  it('SasPay : payé seulement si la session est PAID et la transaction SUCCESS', () => {
    expect(saspayResult({ status: 'PAID', transactionStatus: 'SUCCESS', reference: 'r' }).status).toBe('succeeded');
    expect(saspayResult({ status: 'PAID', transactionStatus: 'PENDING', reference: null }).status).toBe('pending');
    expect(saspayResult({ status: 'PENDING', transactionStatus: 'FAILED', reference: null }).status).toBe('pending');
    expect(saspayResult({ status: 'EXPIRED', transactionStatus: null, reference: null }).status).toBe('failed');
    expect(saspayResult({ status: 'CANCELLED', transactionStatus: null, reference: null }).status).toBe('cancelled');
  });

  it('webhook SasPay : signature du corps brut et horodatage de moins de 5 minutes', () => {
    process.env.SASPAY_WEBHOOK_SECRET = 'secret-de-test';
    const raw = '{"event":"transaction.success","data":{"id":"t1"}}';
    const ts = String(Math.floor(Date.now() / 1000));
    const sig = createHmac('sha256', 'secret-de-test').update(`${ts}.${raw}`).digest('hex');
    expect(validWebhook(raw, sig, ts)).toBe(true);
    expect(validWebhook(raw + ' ', sig, ts)).toBe(false);
    expect(validWebhook(raw, sig, String(Number(ts) - 400))).toBe(false);
    expect(validWebhook(raw, undefined, ts)).toBe(false);
  });

  it('regroupe les durées par motif de route, sans identifiant', () => {
    expect(routeKey('GET', '/api/orders/01a1fdea-2ea0-7444-b9db-ebcdc185e4d6/edit')).toBe('GET /orders/:id/edit');
    expect(routeKey('POST', '/api/orders/paste')).toBe('POST /orders/paste');
  });
});
