import 'server-only';
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { env } from './env';

const key = () => Buffer.from(env().SITE_ENCRYPTION_KEY, 'base64').subarray(0, 32);

/** AES-256-GCM : iv(12) ‖ tag(16) ‖ chiffré, en base64. Pour les clés d'intégration et jetons de pixels. */
export function encrypt(plain: string) {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', key(), iv);
  const body = Buffer.concat([c.update(plain, 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]).toString('base64');
}

export function decrypt(b64: string) {
  const raw = Buffer.from(b64, 'base64');
  const d = createDecipheriv('aes-256-gcm', key(), raw.subarray(0, 12));
  d.setAuthTag(raw.subarray(12, 28));
  return Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString('utf8');
}

export const last4 = (v: string) => v.slice(-4);
export const sha256 = (v: string | Buffer) => createHash('sha256').update(v).digest('hex');
export const hmac = (secret: string, v: string) => createHmac('sha256', secret).update(v).digest('hex');

export function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Jeton signé court (cookie intermédiaire de connexion) : payload.exp.sig */
export function signToken(payload: Record<string, unknown>, ttlSec: number) {
  const body = Buffer.from(JSON.stringify({ ...payload, exp: Date.now() + ttlSec * 1000 })).toString('base64url');
  return `${body}.${hmac(env().SITE_AUTH_SECRET, body)}`;
}

export function readToken<T extends Record<string, unknown>>(token: string | undefined): T | null {
  if (!token) return null;
  const [body, sig] = token.split('.');
  if (!body || !sig || !safeEqual(sig, hmac(env().SITE_AUTH_SECRET, body))) return null;
  const data = JSON.parse(Buffer.from(body, 'base64url').toString()) as T & { exp: number };
  return data.exp > Date.now() ? data : null;
}
