import { describeDevice, isPasswordAcceptable, uuidv7 } from '@koeda/core';
import { schema } from '@koeda/db';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { APIError, createAuthMiddleware, isAPIError } from 'better-auth/api';
import { captcha, emailOTP } from 'better-auth/plugins';
import { logActivity } from './activity';
import { appleClientSecret } from './apple';
import { getDb } from './db';
import { sendCodeEmail } from './email';
import { env, hasApple, hasGoogle, isTurnstileEnabled } from './env';
import { clearFailures, lockedUntil, recordFailure } from './login-guard';
import { getMembership, inAgency } from './membership';
import { isProfileError, parseSignUpProfile } from './profile';

// Jamais saisis directement : validés par nos propres contrôles (profile.ts).
const text = { type: 'string', required: false, input: false } as const;
const date = { type: 'date', required: false, input: false } as const;

// Le proxy (Traefik) pose X-Real-Ip ; X-Forwarded-For peut être forgé par le client.
const clientIp = (headers?: Headers) => headers?.get('x-real-ip') ?? 'local';

const weakPassword = () =>
  new APIError('BAD_REQUEST', { code: 'WEAK_PASSWORD', message: 'Mot de passe trop faible' });

function createAuth() {
  const e = env();
  const { db } = getDb();

  return betterAuth({
    baseURL: e.BETTER_AUTH_URL,
    secret: e.BETTER_AUTH_SECRET,
    database: drizzleAdapter(db, {
      provider: 'pg',
      schema: {
        user: schema.user,
        session: schema.session,
        account: schema.account,
        verification: schema.verification,
      },
    }),
    advanced: {
      cookiePrefix: 'koeda',
      database: { generateId: () => uuidv7() },
      ipAddress: { ipAddressHeaders: ['x-real-ip'] },
    },
    user: {
      additionalFields: {
        firstName: text,
        lastName: text,
        countryCode: text,
        phone: text,
        whatsapp: text,
        marketingOptIn: { type: 'boolean', required: false, input: false, defaultValue: false },
        termsAcceptedAt: date,
        locale: { type: 'string', required: false, input: false, defaultValue: 'fr' },
      },
    },
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      revokeSessionsOnPasswordReset: true,
    },
    emailVerification: { autoSignInAfterVerification: true },
    socialProviders: {
      ...(hasGoogle(e) && {
        google: {
          clientId: e.GOOGLE_CLIENT_ID!,
          clientSecret: e.GOOGLE_CLIENT_SECRET!,
          prompt: 'select_account' as const,
        },
      }),
      ...(hasApple(e) && {
        apple: {
          clientId: e.APPLE_CLIENT_ID!,
          clientSecret: appleClientSecret({
            clientId: e.APPLE_CLIENT_ID!,
            teamId: e.APPLE_TEAM_ID!,
            keyId: e.APPLE_KEY_ID!,
            privateKey: e.APPLE_PRIVATE_KEY!,
          }),
        },
      }),
    },
    trustedOrigins: hasApple(e) ? ['https://appleid.apple.com'] : [],
    rateLimit: {
      enabled: true,
      customRules: {
        '/email-otp/send-verification-otp': { window: 60, max: 3 },
        '/email-otp/request-password-reset': { window: 60, max: 3 },
      },
    },
    databaseHooks: {
      // Journal d'activité (CDC § 8.12) : chaque connexion d'un membre d'agence, avec l'appareil.
      session: {
        create: {
          after: async (session) => {
            try {
              const m = await getMembership(session.userId);
              if (!m) return;
              const device = describeDevice(session.userAgent);
              await inAgency(m.agency.id, session.userId, (tx) => logActivity(tx, m.agency.id, session.userId, 'auth.login', { browser: device.browser, os: device.os }));
            } catch (error) {
              console.error('Journal : connexion non enregistrée', error); // la connexion elle-même n'est pas bloquée
            }
          },
        },
      },
      user: {
        create: {
          before: async (user, ctx) => {
            if (ctx?.path === '/sign-up/email') {
              const profile = await parseSignUpProfile(ctx.body?.profile);
              if (isProfileError(profile)) return false;
              return { data: { ...user, ...profile } };
            }
            // Google / Apple : le reste est demandé ensuite (A-03).
            const [firstName = '', ...rest] = user.name.trim().split(/\s+/);
            return { data: { ...user, firstName, lastName: rest.join(' ') } };
          },
        },
      },
    },
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        if (ctx.path === '/sign-up/email') {
          const profile = await parseSignUpProfile(ctx.body?.profile);
          if (isProfileError(profile)) {
            throw new APIError('BAD_REQUEST', {
              code: 'INVALID_PROFILE',
              message: `Champ invalide : ${profile.field}`,
              field: profile.field,
              reason: profile.reason,
            });
          }
          if (!isPasswordAcceptable(ctx.body.password)) throw weakPassword();
          return { context: { ...ctx, body: { ...ctx.body, name: `${profile.firstName} ${profile.lastName}` } } };
        }
        if (ctx.path === '/change-password' && !isPasswordAcceptable(ctx.body?.newPassword ?? '')) throw weakPassword();
        if (ctx.path === '/email-otp/reset-password' && !isPasswordAcceptable(ctx.body?.password ?? '')) {
          throw weakPassword();
        }
        if (ctx.path === '/sign-in/email') {
          const until = await lockedUntil(String(ctx.body?.email ?? ''), clientIp(ctx.headers));
          if (until) {
            throw new APIError('TOO_MANY_REQUESTS', {
              code: 'ACCOUNT_LOCKED',
              message: 'Trop de tentatives',
              retryAt: until.toISOString(),
            });
          }
        }
      }),
      after: createAuthMiddleware(async (ctx) => {
        if (ctx.path !== '/sign-in/email') return;
        const email = String(ctx.body?.email ?? '');
        const returned = ctx.context.returned;
        if (isAPIError(returned) && returned.statusCode === 401) {
          const remaining = await recordFailure(email, clientIp(ctx.headers));
          throw remaining === 0
            ? new APIError('TOO_MANY_REQUESTS', { code: 'ACCOUNT_LOCKED', message: 'Trop de tentatives' })
            : new APIError('UNAUTHORIZED', {
                code: 'INVALID_EMAIL_OR_PASSWORD',
                message: 'E-mail ou mot de passe incorrect',
                remaining,
              });
        }
        if (!isAPIError(returned)) await clearFailures(email);
      }),
    },
    plugins: [
      ...(isTurnstileEnabled(e.TURNSTILE_SECRET_KEY) ? [captcha({
        provider: 'cloudflare-turnstile',
        secretKey: e.TURNSTILE_SECRET_KEY,
        endpoints: [
          '/sign-up/email',
          '/sign-in/email',
          '/email-otp/send-verification-otp',
          '/email-otp/request-password-reset',
        ],
      })] : []),
      emailOTP({
        otpLength: 6,
        expiresIn: 600,
        allowedAttempts: 5,
        storeOTP: 'hashed',
        disableSignUp: true,
        sendVerificationOnSignUp: true,
        overrideDefaultEmailVerification: true,
        changeEmail: { enabled: true }, // code envoyé à la nouvelle adresse (A-48)
        sendVerificationOTP: async ({ email, otp, type }) => {
          // Pas d'attente : un délai mesurable révélerait l'existence du compte.
          void sendCodeEmail(email, otp, type).catch((error: unknown) =>
            console.error(JSON.stringify({ level: 'error', message: 'envoi du code échoué', cause: String(error) })),
          );
        },
      }),
    ],
  });
}

let instance: ReturnType<typeof createAuth> | undefined;
export const getAuth = () => (instance ??= createAuth());
export type Session = ReturnType<typeof createAuth>['$Infer']['Session'];
