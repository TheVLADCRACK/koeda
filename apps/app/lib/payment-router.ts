import { schema } from '@koeda/db';
import { eq } from 'drizzle-orm';
import { getDb } from './db';
import { env, hasKpay, hasSaspay } from './env';

// Aiguillage des paiements d'abonnement (décision du 30/11) : KPay d'abord dans ses pays, SasPay en relais
// (pays hors KPay, panne KPay, ou mode forcé dans la console). L'agence ne voit jamais le prestataire.

export type Provider = 'kpay' | 'saspay';
export type Method = 'orange' | 'mtn' | 'card' | 'checkout';

/** Pays où KPay encaisse (docs/tools/k-pay/k-pay.md). */
export const KPAY_COUNTRIES = new Set(['CM', 'BJ', 'CG', 'CI', 'GA', 'CD', 'SN', 'KE', 'UG', 'RW', 'SL', 'ZM']);

/** Opérateurs Mobile Money KPay proposés par pays (factures en FCFA) ; la carte passe partout. */
const KPAY_PROVIDERS: Record<string, Partial<Record<'orange' | 'mtn', string>>> = {
  CM: { orange: 'ORANGE_CMR', mtn: 'MTN_MOMO_CMR' },
  CI: { orange: 'ORANGE_CIV', mtn: 'MTN_MOMO_CIV' },
  SN: { orange: 'ORANGE_SEN' },
  BJ: { mtn: 'MTN_MOMO_BEN' },
  CG: { mtn: 'MTN_MOMO_COG' },
};
export const providerOf = (country: string, method: string) => KPAY_PROVIDERS[country]?.[method as 'orange' | 'mtn'];

/** Moyens affichés : ceux de KPay dans ses pays ; ailleurs la page SasPay (opérateur ou carte), sinon la carte KPay. */
export function methodsOf(country: string): Method[] {
  const e = env();
  if (KPAY_COUNTRIES.has(country) || !hasSaspay(e)) return [...(Object.keys(KPAY_PROVIDERS[country] ?? {}) as ('orange' | 'mtn')[]), 'card'];
  return ['checkout'];
}

type Routing = { mode: 'auto' | 'kpay' | 'saspay'; kpayDownUntil: Date | null };
let cached: { at: number; value: Routing } | undefined;

/** Réglage de la console et panne KPay en cours, relus au plus toutes les 15 s. */
async function routing(): Promise<Routing> {
  if (cached && Date.now() - cached.at < 15_000) return cached.value;
  const r = schema.paymentRouting;
  const [row] = await getDb().db.select({ mode: r.mode, kpayDownUntil: r.kpayDownUntil }).from(r).where(eq(r.id, 1));
  const value = row ?? { mode: 'auto' as const, kpayDownUntil: null };
  cached = { at: Date.now(), value };
  return value;
}

/** Prestataires à essayer, dans l'ordre. Vide : aucun prestataire configuré pour ce moyen. */
export async function providersFor(country: string, method: Method): Promise<Provider[]> {
  const e = env();
  const kpay = hasKpay(e) && KPAY_COUNTRIES.has(country) && (method === 'card' || !!providerOf(country, method));
  // Carte KPay hors de ses pays : dernier recours si SasPay n'est pas configuré (KPay convertit la devise).
  const kpayCard = hasKpay(e) && method === 'card';
  const saspay = hasSaspay(e);
  const r = await routing();
  if (r.mode === 'kpay') return kpay || kpayCard ? ['kpay'] : saspay ? ['saspay'] : [];
  if (r.mode === 'saspay') return saspay ? ['saspay'] : kpay || kpayCard ? ['kpay'] : [];
  const down = !!r.kpayDownUntil && +r.kpayDownUntil > Date.now();
  const order: Provider[] = kpay && !down ? ['kpay', 'saspay'] : ['saspay', 'kpay'];
  return order.filter((p) => (p === 'kpay' ? kpay || (kpayCard && !saspay) : saspay));
}

/** Panne du prestataire (pas une erreur du client) : serveur, délai dépassé, réseau, limite de débit. */
export const isOutage = (status: number) => status === 0 || status === 429 || status >= 500;

// shortcut: compteur en mémoire d'un seul processus (VPS unique) ; à déplacer en base si l'API passe sur plusieurs instances.
let failures: number[] = [];

/** 3 pannes KPay en 5 minutes : SasPay passe devant pendant 10 minutes (visible et réglable dans la console). */
export async function kpayFailed(reason: string) {
  const now = Date.now();
  failures = [...failures.filter((t) => now - t < 5 * 60_000), now];
  if (failures.length < 3) return;
  failures = [];
  const until = new Date(now + 10 * 60_000);
  await getDb().db.update(schema.paymentRouting).set({ kpayDownUntil: until, kpayDownReason: reason.slice(0, 200) }).where(eq(schema.paymentRouting.id, 1));
  cached = undefined;
  console.warn(JSON.stringify({ level: 'warn', message: 'KPay en panne : SasPay en relais', until: until.toISOString() }));
}
