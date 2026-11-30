import { createHmac, timingSafeEqual } from 'node:crypto';
import type { ProviderResult } from './billing';
import { env } from './env';

// Client SasPay (docs/tools/saaspay/SKILL.md, spécification OpenAPI) : serveur seulement, clé jamais envoyée au navigateur.
// Relais de KPay (décision du 30/11) : page de paiement hébergée, le client y choisit son opérateur ou sa carte.
const base = () => (env().SASPAY_API_KEY!.startsWith('sk_live_') ? 'https://api.saspay.me/api/v1' : 'https://sandbox-api.saspay.me/api/v1');

/** Statut d'une session : PAID seulement si la transaction est SUCCESS (relu chez la passerelle par SasPay). */
export type SaspayStatus = { status: 'PENDING' | 'PAID' | 'EXPIRED' | 'CANCELLED'; transactionStatus: string | null; reference: string | null };

async function call(path: string, body?: object) {
  const res = await fetch(`${base()}${path}`, {
    method: body ? 'POST' : 'GET',
    cache: 'no-store',
    signal: AbortSignal.timeout(15_000),
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env().SASPAY_API_KEY}` },
    body: body && JSON.stringify(body),
  }).catch((err: Error) => err);
  if (res instanceof Error) return { ok: false as const, status: 0, message: res.name === 'TimeoutError' ? 'Délai dépassé' : 'SasPay injoignable' };
  const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  // Enveloppe { success, data, code } ou objet nu selon la route.
  const data = (json.data && typeof json.data === 'object' ? json.data : json) as Record<string, unknown>;
  if (!res.ok) {
    const err = json.error as { message?: string; code?: string } | undefined;
    return { ok: false as const, status: res.status, message: String(err?.message ?? err?.code ?? res.statusText) };
  }
  return { ok: true as const, data };
}

/**
 * Session de paiement hébergée. Montant en chaîne décimale ; pas d'Idempotency-Key sur cette route (une session
 * ne débite rien tant qu'elle n'est pas payée) : l'idempotence est tenue par notre ligne de paiement.
 */
export async function createCheckout(p: { paymentId: string; amount: number; currency: string; country: string; description: string; customerName: string; phone: string | null; returnUrl: string }) {
  const res = await call('/checkout-sessions/', {
    amount: `${p.amount}.00`,
    currency: p.currency,
    country: p.country,
    description: p.description,
    customer_email: env().SASPAY_CUSTOMER_EMAIL,
    customer_name: p.customerName,
    customer_phone: p.phone ?? '',
    return_url: p.returnUrl,
    metadata: { payment_id: p.paymentId },
    expires_at: new Date(Date.now() + 30 * 60_000).toISOString(),
  });
  if (!res.ok) return res;
  const url = res.data.checkout_url;
  if (typeof res.data.id !== 'string' || typeof url !== 'string' || !url.startsWith('https://')) return { ok: false as const, status: 502, message: 'Réponse SasPay incomplète' };
  return { ok: true as const, id: res.data.id, url };
}

/** Relecture du statut chez SasPay (complète le webhook, ne le remplace pas). */
export async function checkoutStatus(id: string) {
  const res = await call(`/checkout-sessions/${encodeURIComponent(id)}/status/`);
  if (!res.ok) return res;
  const d = res.data;
  const status = ['PENDING', 'PAID', 'EXPIRED', 'CANCELLED'].includes(String(d.status)) ? (String(d.status) as SaspayStatus['status']) : 'PENDING';
  return { ok: true as const, value: { status, transactionStatus: d.transaction_status ? String(d.transaction_status) : null, reference: d.transaction_reference ? String(d.transaction_reference) : null } satisfies SaspayStatus };
}

/** Webhook : horodatage à ±300 s, puis HMAC-SHA256 hex de `${timestamp}.${corps brut}` comparé en temps constant. */
export function validWebhook(raw: string, signature: string | undefined, timestamp: string | undefined) {
  if (!signature || !timestamp || !/^\d{9,11}$/.test(timestamp) || Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false;
  const expected = createHmac('sha256', env().SASPAY_WEBHOOK_SECRET!).update(`${timestamp}.${raw}`).digest('hex');
  return signature.length === expected.length && timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
}

/** Statut SasPay ramené au nôtre : payé seulement si la session est PAID et la transaction SUCCESS. */
export function saspayResult(s: SaspayStatus): ProviderResult {
  if (s.status === 'PAID' && s.transactionStatus === 'SUCCESS') return { status: 'succeeded', reference: s.reference };
  if (s.status === 'EXPIRED') return { status: 'failed', reference: s.reference, failure: 'Session expirée' };
  if (s.status === 'CANCELLED') return { status: 'cancelled', reference: s.reference };
  return { status: 'pending', reference: s.reference }; // un échec sur la page laisse le client réessayer jusqu'à expiration
}

/** Sessions payées récentes (webhook : retrouver notre paiement par `metadata.payment_id`). */
export async function paidSessions() {
  const res = await call('/checkout-sessions/?status=PAID&page_size=50');
  if (!res.ok) return [];
  const list = Array.isArray(res.data.results) ? (res.data.results as Record<string, unknown>[]) : [];
  return list.map((x) => ({ id: String(x.id), transaction: x.transaction ? String(x.transaction) : null, paymentId: String((x.metadata as Record<string, unknown> | null)?.payment_id ?? '') }));
}
