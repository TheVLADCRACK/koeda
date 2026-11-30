import { createHmac, timingSafeEqual } from 'node:crypto';

// Signature des inscriptions confirmées par l'app : HMAC-SHA256(secret, `${timestamp}.${corps brut}`), en hexadécimal.
// Fenêtre de 5 minutes ; l'identifiant d'événement unique empêche le rejeu (docs/site/CONVERSIONS.md).
export const WINDOW_MS = 5 * 60_000;

export function signConversion(secret: string, timestamp: string, raw: string) {
  return createHmac('sha256', secret).update(`${timestamp}.${raw}`).digest('hex');
}

export function verifyConversion(secret: string, timestamp: string | null, signature: string | null, raw: string, now = Date.now()) {
  if (!timestamp || !signature || !/^\d{10,13}$/.test(timestamp) || !/^[a-f0-9]{64}$/.test(signature)) return false;
  const ms = timestamp.length === 10 ? Number(timestamp) * 1000 : Number(timestamp);
  if (Math.abs(now - ms) > WINDOW_MS) return false;
  const a = Buffer.from(signConversion(secret, timestamp, raw), 'hex');
  const b = Buffer.from(signature, 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}
