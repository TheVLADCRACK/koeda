'use server';

import { and, eq, ne, sql } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireAdmin } from '@/lib/admin';
import { auth } from '@/lib/auth';
import { revalidateBlog } from '@/lib/blog';
import { encrypt, last4 } from '@/lib/crypto';
import { db, schema } from '@/lib/db';
import { slugify } from '@/lib/doc';
import { PLATFORMS, dispatchConversion } from '@/lib/pixels';
import { moveRedirect } from '@/lib/redirects';
import { testSearchConsole } from '@/lib/search-console';
import { ensureAuthor } from './posts';

const str = (f: FormData, k: string, max = 300) => String(f.get(k) ?? '').trim().slice(0, max);
type R = { ok?: string; error?: string };

/* ——— Catégories ——— */
export async function saveCategory(_: R, f: FormData): Promise<R> {
  await requireAdmin();
  const id = str(f, 'id');
  const name = str(f, 'name', 80);
  let slug = slugify(str(f, 'slug', 80) || name);
  if (!name || !slug) return { error: 'Nom obligatoire.' };
  if (slug === 'admin') return { error: 'L’adresse « admin » est réservée.' };
  const clash = await db.select({ id: schema.categories.id }).from(schema.categories).where(and(eq(schema.categories.slug, slug), id ? ne(schema.categories.id, id) : sql`true`)).limit(1);
  if (clash.length) slug = `${slug}-2`;
  const values = { name, slug, description: str(f, 'description', 400) || null, intro: str(f, 'intro', 1500) || null, seoTitle: str(f, 'seoTitle', 80) || null, seoDescription: str(f, 'seoDescription', 200) || null, updatedAt: new Date() };
  if (id) {
    const [old] = await db.select({ slug: schema.categories.slug }).from(schema.categories).where(eq(schema.categories.id, id));
    await db.update(schema.categories).set(values).where(eq(schema.categories.id, id));
    if (old && old.slug !== slug) await moveRedirect(`/blog/categorie/${old.slug}`, `/blog/categorie/${slug}`);
  } else {
    const [{ n }] = (await db.select({ n: sql<number>`coalesce(max(position), 0)::int` }).from(schema.categories)) as [{ n: number }];
    await db.insert(schema.categories).values({ ...values, position: n + 1 });
  }
  revalidateBlog();
  revalidatePath('/blog/admin/categories');
  return { ok: 'Catégorie enregistrée.' };
}

export async function reorderCategories(ids: string[]) {
  await requireAdmin();
  await db.transaction(async (tx) => {
    for (const [i, id] of ids.entries()) await tx.update(schema.categories).set({ position: i + 1 }).where(eq(schema.categories.id, id));
  });
  revalidateBlog();
}

export async function deleteCategory(id: string) {
  await requireAdmin();
  await db.delete(schema.categories).where(eq(schema.categories.id, id));
  revalidateBlog();
  revalidatePath('/blog/admin/categories');
}

/* ——— Demandes de contact ——— */
export async function setContactStatus(id: string, status: 'new' | 'contacted' | 'converted' | 'dropped', note?: string) {
  await requireAdmin();
  await db.update(schema.contactRequests).set({ status, ...(note !== undefined ? { note: note.slice(0, 1000) } : {}), updatedAt: new Date() }).where(eq(schema.contactRequests.id, id));
  revalidatePath('/blog/admin/demandes');
}

/* ——— Redirections ——— */
export async function addRedirect(_: R, f: FormData): Promise<R> {
  await requireAdmin();
  const from = str(f, 'from');
  const to = str(f, 'to');
  if (!from.startsWith('/') || !(to.startsWith('/') || /^https:\/\//.test(to))) return { error: 'Utilisez des chemins qui commencent par / (ou une adresse https:// en destination).' };
  if (from === to) return { error: 'La source et la destination sont identiques.' };
  if (from.startsWith('/blog/admin') || from.startsWith('/api/')) return { error: 'Chemin réservé.' };
  await moveRedirect(from, to);
  await db.update(schema.redirects).set({ origin: 'manual' }).where(eq(schema.redirects.fromPath, from));
  await db.delete(schema.notFoundLog).where(eq(schema.notFoundLog.path, from));
  revalidatePath('/blog/admin/redirections');
  return { ok: 'Redirection créée.' };
}

export async function deleteRedirect(id: string) {
  await requireAdmin();
  await db.delete(schema.redirects).where(eq(schema.redirects.id, id));
  revalidatePath('/blog/admin/redirections');
}

export async function ignoreNotFound(path: string) {
  await requireAdmin();
  await db.delete(schema.notFoundLog).where(eq(schema.notFoundLog.path, path));
  revalidatePath('/blog/admin/redirections');
}

/* ——— Pixels ——— */
const pixel = z.object({ platform: z.enum(['meta', 'tiktok', 'snapchat', 'linkedin', 'google_ads', 'ga4']), pixelId: z.string().trim().max(120), token: z.string().trim().max(800), enabled: z.boolean(), testMode: z.boolean(), testCode: z.string().trim().max(80), conversionRule: z.string().trim().max(80) });

export async function savePixel(_: R, f: FormData): Promise<R> {
  await requireAdmin();
  const d = pixel.safeParse({ platform: f.get('platform'), pixelId: str(f, 'pixelId', 120), token: str(f, 'token', 800), enabled: f.get('enabled') === 'on', testMode: f.get('testMode') === 'on', testCode: str(f, 'testCode', 80), conversionRule: str(f, 'conversionRule', 80) });
  if (!d.success) return { error: 'Données invalides.' };
  const v = d.data;
  const token = v.token ? { tokenCiphertext: encrypt(v.token), tokenLast4: last4(v.token) } : {};
  const values = { pixelId: v.pixelId, enabled: v.enabled, testMode: v.testMode, testCode: v.testCode || null, extra: (v.conversionRule ? { conversionRule: v.conversionRule } : {}) as Record<string, string>, updatedAt: new Date(), ...token };
  await db.insert(schema.pixels).values({ platform: v.platform, ...values }).onConflictDoUpdate({ target: schema.pixels.platform, set: values });
  revalidatePath('/blog/admin/pixels');
  return { ok: `${PLATFORMS.find((p) => p.id === v.platform)?.name} enregistré.` };
}

export async function clearPixelToken(platform: string) {
  await requireAdmin();
  await db.update(schema.pixels).set({ tokenCiphertext: null, tokenLast4: null }).where(eq(schema.pixels.platform, platform));
  revalidatePath('/blog/admin/pixels');
}

/** Envoie un événement de test (identifiant préfixé « test- ») pour vérifier les jetons. */
export async function testPixels(): Promise<R> {
  await requireAdmin();
  await dispatchConversion({ eventId: `test-${crypto.randomUUID()}`, name: 'Lead', url: process.env.NEXT_PUBLIC_SITE_URL });
  revalidatePath('/blog/admin/pixels');
  return { ok: 'Événement de test envoyé : voir le journal ci-dessous.' };
}

/* ——— Intégrations (clés chiffrées AES-256-GCM, jamais renvoyées au navigateur) ——— */
export async function saveIntegration(_: R, f: FormData): Promise<R> {
  await requireAdmin();
  const key = str(f, 'key', 30);
  if (!['ai', 'search_console', 'email'].includes(key)) return { error: 'Intégration inconnue.' };
  const secret = String(f.get('secret') ?? '').trim();
  const meta: Record<string, string> = {};
  for (const k of ['provider', 'model', 'siteUrl', 'apiId', 'from']) {
    const v = str(f, k, 300);
    if (v) meta[k] = v;
  }
  if (key === 'search_console' && secret) {
    try {
      const j = JSON.parse(secret) as { client_email?: string; private_key?: string };
      if (!j.client_email || !j.private_key) throw new Error('champs manquants');
    } catch {
      return { error: 'Collez le fichier JSON complet du compte de service Google.' };
    }
  }
  const [old] = await db.select().from(schema.integrations).where(eq(schema.integrations.key, key));
  if (!secret && !old) return { error: 'Saisissez la clé.' };
  const values = { meta: { ...(old?.meta ?? {}), ...meta }, updatedAt: new Date(), ...(secret ? { ciphertext: encrypt(secret), last4: last4(secret.replace(/\s+$/, '')) } : {}) };
  if (old) await db.update(schema.integrations).set(values).where(eq(schema.integrations.key, key));
  else await db.insert(schema.integrations).values({ key, ciphertext: encrypt(secret), last4: last4(secret), meta: values.meta });
  revalidatePath('/blog/admin/integrations');
  return { ok: 'Intégration enregistrée.' };
}

export async function deleteIntegration(key: string) {
  await requireAdmin();
  await db.delete(schema.integrations).where(eq(schema.integrations.key, key));
  revalidatePath('/blog/admin/integrations');
}

export async function testIntegration(key: string): Promise<R> {
  await requireAdmin();
  if (key === 'search_console') {
    const r = await testSearchConsole();
    return r.ok ? { ok: r.message } : { error: r.message };
  }
  if (key === 'ai') {
    const { aiComplete } = await import('@/lib/ai');
    try {
      await aiComplete('Réponds seulement « ok ».', 'Test de connexion');
      return { ok: 'Connexion réussie.' };
    } catch (e) {
      return { error: (e as Error).message };
    }
  }
  return { error: 'Pas de test disponible.' };
}

/* ——— Compte : profil d'auteur, sessions, statistiques ——— */
export async function saveAuthor(_: R, f: FormData): Promise<R> {
  const a = await requireAdmin();
  const id = await ensureAuthor(a);
  const name = str(f, 'name', 80);
  if (!name) return { error: 'Nom obligatoire.' };
  const slug = slugify(str(f, 'slug', 80) || name);
  if (!slug || slug === 'admin') return { error: 'Adresse invalide.' };
  const taken = await db.select({ id: schema.authors.id }).from(schema.authors).where(and(eq(schema.authors.slug, slug), ne(schema.authors.id, id))).limit(1);
  if (taken.length) return { error: 'Adresse déjà utilisée.' };
  const sameAs = str(f, 'sameAs', 1000).split(/\s+/).filter((u) => /^https:\/\//.test(u)).slice(0, 5);
  await db.update(schema.authors).set({ name, slug, role: str(f, 'role', 80) || null, bio: str(f, 'bio', 600) || null, sameAs }).where(eq(schema.authors.id, id));
  revalidateBlog();
  return { ok: 'Profil enregistré.' };
}

export async function revokeSession(token: string, sessionId: string) {
  await requireAdmin();
  await auth().revokeSession({ token });
  await db.delete(schema.adminMfaSessions).where(eq(schema.adminMfaSessions.sessionId, sessionId));
  revalidatePath('/blog/admin/compte');
}

export async function setExcludeStats(exclude: boolean) {
  const a = await requireAdmin();
  await db.update(schema.adminMfaSessions).set({ excludeFromStats: exclude }).where(eq(schema.adminMfaSessions.sessionId, a.sessionId));
  const { cookies } = await import('next/headers');
  const c = await cookies();
  if (exclude) c.set('koeda_nostats', '1', { sameSite: 'lax', path: '/', maxAge: 365 * 86400, secure: process.env.NODE_ENV === 'production' });
  else c.delete('koeda_nostats');
  revalidatePath('/blog/admin/compte');
}
