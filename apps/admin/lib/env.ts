import { z } from 'zod';

// Validé au premier accès : le build n'exige pas les secrets, le démarrage si.
const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  ADMIN_DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  ADMIN_AUTH_SECRET: z.string().min(32),
  ADMIN_AUTH_URL: z.url(),
  BETTER_AUTH_URL: z.url(), // adresse du back-office des agences (liens « Ouvrir »)
  PUBLIC_SITE_URL: z.url().optional().or(z.literal('').transform(() => undefined)), // lien « Koeda » des documents
});

let cached: z.infer<typeof schema> | undefined;
export function env() {
  if (!cached) {
    const parsed = schema.safeParse(process.env);
    if (!parsed.success) throw new Error(`Variables d'environnement invalides : ${z.prettifyError(parsed.error)}`);
    cached = parsed.data;
  }
  return cached;
}
