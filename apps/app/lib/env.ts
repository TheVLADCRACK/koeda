import { z } from 'zod';

const optional = z.string().optional().transform((v) => v || undefined); // vide = absent

// Validé au premier accès : le build n'exige pas les secrets, le démarrage si.
const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    BETTER_AUTH_SECRET: z.string().min(32),
    BETTER_AUTH_URL: z.url(),
    TURNSTILE_SECRET_KEY: z.string().min(1),
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: z.string().min(1),
    // Site public : porté par le mot « Koeda » dans « Généré avec Koeda » des documents (jamais écrit en clair).
    PUBLIC_SITE_URL: z.url().optional().or(z.literal('').transform(() => undefined)),
    // Facultatifs : le bouton correspondant n'apparaît que si les clés sont présentes.
    GOOGLE_CLIENT_ID: optional,
    GOOGLE_CLIENT_SECRET: optional,
    APPLE_CLIENT_ID: optional,
    APPLE_TEAM_ID: optional,
    APPLE_KEY_ID: optional,
    APPLE_PRIVATE_KEY: optional,
    // KPay (abonnements) : sans ces trois clés, le paiement est indisponible (jamais simulé).
    KPAY_API_KEY: optional,
    KPAY_SECRET_KEY: optional,
    KPAY_WEBHOOK_SECRET: optional,
    // Web Push : facultatif ; sans clés, notifications seulement onglet ouvert.
    VAPID_PUBLIC_KEY: optional,
    VAPID_PRIVATE_KEY: optional,
    VAPID_SUBJECT: optional,
  })
  .refine((e) => e.NODE_ENV !== 'production' || !e.TURNSTILE_SECRET_KEY.startsWith('1x0000'), {
    message: 'Les clés Turnstile de test sont interdites en production',
    path: ['TURNSTILE_SECRET_KEY'],
  })
  .refine((e) => e.NODE_ENV !== 'production' || !e.KPAY_API_KEY?.startsWith('kpay_test_'), {
    message: 'Les clés KPay de test sont interdites en production',
    path: ['KPAY_API_KEY'],
  });

export type Env = z.infer<typeof schema>;
let cached: Env | undefined;

export function env(): Env {
  if (!cached) {
    const parsed = schema.safeParse(process.env);
    if (!parsed.success) {
      throw new Error(`Variables d'environnement invalides : ${z.prettifyError(parsed.error)}`);
    }
    cached = parsed.data;
  }
  return cached;
}

export const hasGoogle = (e: Env) => Boolean(e.GOOGLE_CLIENT_ID && e.GOOGLE_CLIENT_SECRET);
export const hasKpay = (e: Env) => Boolean(e.KPAY_API_KEY && e.KPAY_SECRET_KEY && e.KPAY_WEBHOOK_SECRET);
export const hasPush = (e: Env) => Boolean(e.VAPID_PUBLIC_KEY && e.VAPID_PRIVATE_KEY && e.VAPID_SUBJECT);
export const hasApple = (e: Env) =>
  Boolean(e.APPLE_CLIENT_ID && e.APPLE_TEAM_ID && e.APPLE_KEY_ID && e.APPLE_PRIVATE_KEY);

/**
 * shortcut: avec les clés de test (toujours valides), Turnstile n'est ni affiché ni vérifié en local,
 * car Cloudflare n'est pas joignable depuis tous les postes. À retirer si l'on veut tester le widget en local.
 */
export const isTurnstileEnabled = (siteOrSecretKey: string) => !siteOrSecretKey.startsWith('1x0000');
