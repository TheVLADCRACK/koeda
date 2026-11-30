import { createHmac } from 'node:crypto';
import { env } from './env';

/**
 * Confirme au site public qu'un compte a réellement été créé (attribution de l'inscription à la visite d'origine).
 * Transmis : identifiant de visite aléatoire (kv), date, formule visée, pays. Aucun nom, e-mail ni téléphone.
 * Signé HMAC-SHA256 (SITE_CONVERSION_SECRET). Sans les deux variables, rien n'est envoyé. Ne bloque jamais l'inscription.
 */
export async function confirmSignupToSite(p: { agencyId: string; kv?: string; plan?: string; country: string }) {
  const { SITE_CONVERSION_URL: url, SITE_CONVERSION_SECRET: secret } = env();
  if (!url || !secret || !p.kv || !/^[a-f0-9]{32}$/.test(p.kv)) return;
  const body = JSON.stringify({
    eventId: `signup-${p.agencyId}`,
    kv: p.kv,
    occurredAt: new Date().toISOString(),
    plan: ['essentiel', 'pro', 'business'].includes(p.plan ?? '') ? p.plan : null,
    country: /^[A-Z]{2}$/.test(p.country) ? p.country : null,
  });
  const ts = String(Date.now());
  try {
    const res = await fetch(url, {
      method: 'POST',
      signal: AbortSignal.timeout(4000),
      headers: { 'content-type': 'application/json', 'x-koeda-timestamp': ts, 'x-koeda-signature': createHmac('sha256', secret).update(`${ts}.${body}`).digest('hex') },
      body,
    });
    if (!res.ok) console.warn(JSON.stringify({ level: 'warn', message: 'conversion non confirmée au site', status: res.status }));
  } catch (error) {
    console.warn(JSON.stringify({ level: 'warn', message: 'site public injoignable pour la conversion', cause: String(error) }));
  }
}
