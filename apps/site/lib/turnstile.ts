import 'server-only';
import { env } from './env';

/** Vérifie un jeton Cloudflare Turnstile côté serveur. Délai court : un Turnstile lent ne bloque pas plus de 5 s. */
export async function verifyTurnstile(token: string | null | undefined, ip: string) {
  if (!token) return false;
  try {
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: new URLSearchParams({ secret: env().TURNSTILE_SECRET_KEY, response: token, remoteip: ip }),
      signal: AbortSignal.timeout(5000),
    });
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch (e) {
    console.error('[turnstile] vérification impossible', (e as Error).message);
    return false;
  }
}
