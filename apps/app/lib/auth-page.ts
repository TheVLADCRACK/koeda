import { headers } from 'next/headers';
import { getAuth } from './auth';
import { env, hasApple, hasGoogle, isTurnstileEnabled } from './env';

export async function currentSession() {
  return getAuth().api.getSession({ headers: await headers() });
}

/** Ce que les écrans publics ont besoin de savoir de la configuration, sans aucun secret. */
export function publicAuthConfig() {
  const e = env();
  return {
    providers: { google: hasGoogle(e), apple: hasApple(e) },
    turnstileSiteKey: isTurnstileEnabled(e.NEXT_PUBLIC_TURNSTILE_SITE_KEY) ? e.NEXT_PUBLIC_TURNSTILE_SITE_KEY : null,
  };
}
