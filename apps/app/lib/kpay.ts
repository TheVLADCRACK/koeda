import { createHmac, timingSafeEqual } from 'node:crypto';
import type { ProviderResult } from './billing';
import { env } from './env';

// Client KPay (docs/tools/k-pay/kpay-context-en-node.md) : serveur seulement, clés jamais envoyées au navigateur.
const BASE = 'https://admin.kpay.site/api/v1/payments';

export type KpayStatus = 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'CANCELLED';
export interface KpayTransaction {
  id: string;
  reference: string;
  status: KpayStatus;
  amount: number;
  currency?: string;
  externalId: string;
  failureReason?: string | null;
  paymentUrl?: string;
}

async function call(path: string, init?: { body: object }) {
  const e = env();
  const res = await fetch(`${BASE}${path}`, {
    method: init ? 'POST' : 'GET',
    cache: 'no-store',
    signal: AbortSignal.timeout(15_000),
    headers: { 'Content-Type': 'application/json', 'X-API-Key': e.KPAY_API_KEY!, 'X-Secret-Key': e.KPAY_SECRET_KEY! },
    body: init && JSON.stringify(init.body),
  }).catch((err: Error) => err);
  // Délai dépassé ou réseau : statut 0, compté comme une panne (bascule vers SasPay).
  if (res instanceof Error) return { ok: false as const, status: 0, message: res.name === 'TimeoutError' ? 'Délai dépassé' : 'KPay injoignable' };
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) return { ok: false as const, status: res.status, message: String(data.message ?? res.statusText) };
  // shortcut: le nom du champ de la page hébergée n'est pas documenté ; on accepte les noms usuels, à confirmer avec les clés de test.
  const url = [data.paymentUrl, data.gatewayUrl, data.checkoutUrl, data.url].find((u): u is string => typeof u === 'string' && u.startsWith('https://'));
  return { ok: true as const, tx: { ...(data as unknown as KpayTransaction), paymentUrl: url } };
}

/** Initiation : Mobile Money (push USSD) ou carte (page hébergée, conversion faite par KPay). Ne confirme rien. */
export const initPayment = (body: { amount: number; currency: string; externalId: string; description: string } & ({ provider: string; phoneNumber: string } | { paymentMethod: 'CARD'; returnUrl: string })) =>
  call('/init', { body });

/** Relecture du statut chez KPay (complète le webhook, ne le remplace pas). */
export const getPayment = (id: string) => call(`/${encodeURIComponent(id)}`);

/** Signature HMAC-SHA256 hex du corps brut, comparée en temps constant. */
export function validSignature(raw: string, signature: string | undefined) {
  const expected = createHmac('sha256', env().KPAY_WEBHOOK_SECRET!).update(raw).digest('hex');
  return !!signature && signature.length === expected.length && timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
}

export const isFinal = (s: string) => s === 'COMPLETED' || s === 'FAILED' || s === 'CANCELLED';

/** Statut KPay ramené au nôtre ; COMPLETED avec un autre montant ou un autre paiement = refus (« mismatch »). */
export function kpayResult(pay: { id: string; amount: number; currencyCode: string }, tx: KpayTransaction): ProviderResult {
  const mismatch = tx.externalId !== pay.id || ((!tx.currency || tx.currency === pay.currencyCode) && tx.amount !== pay.amount);
  if (tx.status === 'COMPLETED') return mismatch ? { status: 'failed', reference: tx.reference, failure: 'mismatch' } : { status: 'succeeded', reference: tx.reference };
  const status = tx.status === 'FAILED' ? 'failed' : tx.status === 'CANCELLED' ? 'cancelled' : 'pending';
  return { status, reference: tx.reference ?? null, failure: tx.failureReason ?? null };
}
