import 'server-only';
import { z } from 'zod';

const optional = z.string().optional().transform((v) => v || undefined); // vide = absent
const key32 = z.string().refine((v) => Buffer.from(v, 'base64').length >= 32, 'au moins 32 octets en base64');

// Validé au premier accès : le build n'exige pas les secrets, le démarrage du serveur si.
const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    NEXT_PUBLIC_SITE_URL: z.url(),
    NEXT_PUBLIC_APP_URL: z.url(),
    // Lien de téléchargement de l'app livreur (publication externe) ; vide = APK de la page /livreur (Neon Storage).
    NEXT_PUBLIC_DRIVER_APK_URL: z.url().optional().or(z.literal('').transform(() => undefined)),
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    NEON_AUTH_BASE_URL: z.url(),
    NEON_AUTH_COOKIE_SECRET: z.string().min(32),
    NEON_STORAGE_ENDPOINT: z.url(),
    NEON_STORAGE_REGION: z.string().default('eu-central-1'),
    NEON_STORAGE_BUCKET: z.string().min(1),
    NEON_STORAGE_ACCESS_KEY_ID: z.string().min(1),
    NEON_STORAGE_SECRET_ACCESS_KEY: z.string().min(1),
    NEON_STORAGE_PUBLIC_URL: z.url(),
    ADMIN_EMAILS: z.string().default(''),
    SITE_AUTH_SECRET: key32,
    SITE_ENCRYPTION_KEY: key32,
    SITE_CONVERSION_SECRET: z.string().min(32),
    CRON_SECRET: z.string().min(32),
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: z.string().min(1),
    TURNSTILE_SECRET_KEY: z.string().min(1),
    CONTACT_NOTIFICATION_EMAIL: optional,
    EMAIL_API_ID: optional,
    EMAIL_API_SECRET: optional,
    EMAIL_FROM: optional,
    ANALYTICS_RAW_RETENTION_DAYS: z.coerce.number().int().min(30).default(395),
    ANALYTICS_EXCLUDED_IPS: z.string().default(''),
    GSC_SITE_URL: optional,
    GSC_SERVICE_ACCOUNT_JSON: optional,
    AI_PROVIDER: optional,
    AI_API_KEY: optional,
    INDEXNOW_KEY: optional,
    ALLOW_AI_CRAWLERS: z.enum(['true', 'false']).default('true'),
  })
  .refine((e) => !(e.NODE_ENV === 'production' && e.NEXT_PUBLIC_SITE_URL.startsWith('https://')) || !e.TURNSTILE_SECRET_KEY.startsWith('1x0000'), {
    // Mise en ligne (adresse https) : clés de test interdites. Un build local en http reste possible pour la recette.
    message: 'Les clés Turnstile de test sont interdites en production',
    path: ['TURNSTILE_SECRET_KEY'],
  })
  .refine((e) => e.SITE_AUTH_SECRET !== e.SITE_ENCRYPTION_KEY && e.SITE_AUTH_SECRET !== e.SITE_CONVERSION_SECRET, {
    message: 'Les secrets du site doivent être distincts',
    path: ['SITE_AUTH_SECRET'],
  });

export type Env = z.infer<typeof schema>;
let cached: Env | undefined;

export function env(): Env {
  if (!cached) {
    const parsed = schema.safeParse(process.env);
    if (!parsed.success) throw new Error(`Variables d'environnement invalides : ${z.prettifyError(parsed.error)}`);
    cached = parsed.data;
  }
  return cached;
}

/** Relu à chaque appel : retirer une adresse du .env coupe l'accès au prochain redémarrage. */
export const adminEmails = () =>
  new Set(env().ADMIN_EMAILS.split(',').map((e) => e.trim().toLowerCase()).filter(Boolean));
