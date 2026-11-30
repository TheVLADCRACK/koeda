'use server';

import { eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/admin';
import { db, schema } from '@/lib/db';
import { deleteObject, headObject } from '@/lib/storage';

const r = schema.apkReleases;
const refresh = () => {
  revalidatePath('/blog/admin/apk');
  revalidatePath('/[lang]/livreur', 'page');
};

export async function publishRelease(id: string) {
  await requireAdmin();
  await db.update(r).set({ status: 'published', publishedAt: new Date() }).where(eq(r.id, id));
  refresh();
}

export async function withdrawRelease(id: string) {
  await requireAdmin();
  await db.update(r).set({ status: 'withdrawn' }).where(eq(r.id, id));
  refresh();
}

/** Supprime une version jamais publiée (brouillon) et son fichier. */
export async function deleteDraft(id: string) {
  await requireAdmin();
  const [row] = await db.delete(r).where(eq(r.id, id)).returning();
  if (row && row.status === 'draft') await deleteObject(row.key);
  refresh();
}

/** Vérifie les en-têtes réellement servis par le stockage (Content-Type APK, Content-Disposition attachment). */
export async function checkHeaders(id: string) {
  await requireAdmin();
  const [row] = await db.select().from(r).where(eq(r.id, id));
  if (!row) return { error: 'Version introuvable.' };
  const h = await headObject(row.key);
  const ok = h.ok && h.type === 'application/vnd.android.package-archive' && Boolean(h.disposition?.startsWith('attachment'));
  return ok ? { ok: `En-têtes corrects (${h.type}, ${h.disposition}).` } : { error: `En-têtes servis : ${h.type ?? 'aucun'} / ${h.disposition ?? 'pas de Content-Disposition'}.` };
}
