import { uuidv7 } from '@koeda/core';
import { schema } from '@koeda/db';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { createAuthMiddleware } from 'better-auth/api';
import { twoFactor } from 'better-auth/plugins';
import { headers } from 'next/headers';
import { cache } from 'react';
import { audit } from './audit';
import { getDb } from './db';
import { env } from './env';

/**
 * Comptes de la console (CDC § 8.17.2) : séparés des comptes agences (schéma admin, secret et cookie propres).
 * Pas d'inscription, pas de Google : un super admin invite. Code e-mail à chaque connexion (10 min, 5 essais).
 */
function createAuth() {
  const e = env();
  return betterAuth({
    appName: 'Koeda Console',
    baseURL: e.ADMIN_AUTH_URL,
    secret: e.ADMIN_AUTH_SECRET,
    database: drizzleAdapter(getDb().db, {
      provider: 'pg',
      schema: { user: schema.adminUser, session: schema.adminSession, account: schema.adminAccount, verification: schema.adminVerification, twoFactor: schema.adminTwoFactor },
    }),
    advanced: { cookiePrefix: 'koeda_admin', database: { generateId: () => uuidv7() }, ipAddress: { ipAddressHeaders: ['x-real-ip'] } },
    user: { additionalFields: { role: { type: 'string', input: false } } },
    emailAndPassword: { enabled: true, disableSignUp: true, minPasswordLength: 12, maxPasswordLength: 128 },
    session: { expiresIn: 60 * 60 * 12, updateAge: 60 * 60 }, // 12 h
    // shortcut: limite par adresse IP (5 essais / 30 min) ; un blocage par compte viendra avec la mise en production.
    rateLimit: { enabled: true, window: 60, max: 60, customRules: { '/sign-in/email': { window: 1800, max: 5 }, '/two-factor/verify-otp': { window: 600, max: 10 } } },
    plugins: [
      twoFactor({
        otpOptions: {
          period: 10,
          allowedAttempts: 5,
          // shortcut: e-mail affiché dans le terminal en local ; SendPulse à brancher pour la production.
          sendOTP: async ({ user, otp }) => {
            if (e.NODE_ENV === 'production') throw new Error("Aucun service d'e-mail configuré");
            console.info(`[e-mail local] code console → ${user.email} : ${otp}`);
          },
        },
      }),
    ],
    hooks: {
      after: createAuthMiddleware(async (ctx) => {
        // Journal : chaque connexion réussie d'un administrateur (après le code).
        if (ctx.path === '/two-factor/verify-otp' && ctx.context.newSession) {
          const u = ctx.context.newSession.user;
          await audit({ id: u.id, name: u.name }, 'admin.login', null, {});
        }
      }),
    },
  });
}

let instance: ReturnType<typeof createAuth> | undefined;
export const getAuth = () => (instance ??= createAuth());

export type Admin = { id: string; name: string; email: string; role: 'super_admin' | 'support' };

/** Administrateur connecté (une fois par requête). */
export const currentAdmin = cache(async (): Promise<Admin | null> => {
  const s = await getAuth().api.getSession({ headers: await headers() });
  if (!s) return null;
  const u = s.user as typeof s.user & { role: Admin['role'] };
  return { id: u.id, name: u.name, email: u.email, role: u.role };
});
