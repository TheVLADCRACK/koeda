import 'server-only';
import { createNeonAuth } from '@neondatabase/auth/next/server';
import { env } from './env';

// Neon Auth (Better Auth géré) : utilisateurs et sessions dans le schéma neon_auth de koeda-site, e-mails envoyés par Neon.
let instance: ReturnType<typeof createNeonAuth> | undefined;
export const auth = () =>
  (instance ??= createNeonAuth({
    baseUrl: env().NEON_AUTH_BASE_URL,
    cookies: { secret: env().NEON_AUTH_COOKIE_SECRET, sessionDataTtl: 60 },
    logLevel: 'warn',
  }));
