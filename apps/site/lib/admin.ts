import 'server-only';
import { eq } from 'drizzle-orm';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { auth } from './auth';
import { db, schema } from './db';
import { adminEmails, env } from './env';

export type Admin = { email: string; name: string; sessionId: string; excludeFromStats: boolean };

/**
 * Seule porte d'entrée de l'admin : session Neon valide + e-mail toujours dans ADMIN_EMAILS
 * + session passée par les deux étapes (mot de passe puis code e-mail). Vérifiée côté serveur à chaque requête.
 */
export const currentAdmin = cache(async (): Promise<Admin | null> => {
  const { data } = await auth().getSession();
  const email = data?.user?.email?.toLowerCase();
  const sessionId = data?.session?.id;
  if (!email || !sessionId || !adminEmails().has(email)) return null;
  const [mfa] = await db.select().from(schema.adminMfaSessions).where(eq(schema.adminMfaSessions.sessionId, sessionId)).limit(1);
  if (!mfa || mfa.email !== email) return null;
  return { email, name: data.user.name || email, sessionId, excludeFromStats: mfa.excludeFromStats };
});

export async function requireAdmin() {
  const a = await currentAdmin();
  if (!a) redirect('/blog/admin/connexion');
  return a;
}

/** Protection CSRF des actions et API de l'admin : l'origine doit être celle du site. */
export async function assertSameOrigin() {
  const h = await headers();
  const origin = h.get('origin');
  const site = new URL(env().NEXT_PUBLIC_SITE_URL).origin;
  const host = h.get('x-forwarded-host') ?? h.get('host');
  if (!origin || (origin !== site && new URL(origin).host !== host)) throw new Error('Origine refusée');
}

/** Pour les routes /api/admin : null si non autorisé. Origine vérifiée pour toute écriture (CSRF). */
export async function adminOr401(method: string) {
  if (method !== 'GET' && method !== 'HEAD') {
    try {
      await assertSameOrigin();
    } catch {
      return null;
    }
  }
  return currentAdmin();
}

export const PENDING_COOKIE = 'koeda_admin_step';
export async function clearPending() {
  (await cookies()).delete(PENDING_COOKIE);
}
