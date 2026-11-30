import 'server-only';
import { eq, sql } from 'drizzle-orm';
import { permanentRedirect } from 'next/navigation';
import { db, schema } from './db';

/** Redirection 301 enregistrée pour ce chemin ? Consultée seulement quand la page n'existe pas (aucun coût sinon). */
export async function redirectIfKnown(path: string) {
  let to: string | undefined;
  try {
    const [row] = await db.update(schema.redirects).set({ hits: sql`${schema.redirects.hits} + 1`, lastHitAt: new Date() }).where(eq(schema.redirects.fromPath, path)).returning({ to: schema.redirects.toPath });
    to = row?.to;
  } catch (e) {
    console.error('[redirections] lecture impossible', (e as Error).message);
  }
  if (to) permanentRedirect(to);
}

/**
 * Nouvelle adresse d'un article ou d'une catégorie : crée la 301 et met à jour celles qui pointaient vers l'ancienne
 * (jamais de chaîne de redirections), et supprime une éventuelle redirection qui partirait de la nouvelle adresse (boucle).
 */
export async function moveRedirect(from: string, to: string) {
  if (from === to) return;
  await db.transaction(async (tx) => {
    await tx.delete(schema.redirects).where(eq(schema.redirects.fromPath, to));
    await tx.update(schema.redirects).set({ toPath: to }).where(eq(schema.redirects.toPath, from));
    await tx.insert(schema.redirects).values({ fromPath: from, toPath: to, origin: 'auto' }).onConflictDoUpdate({ target: schema.redirects.fromPath, set: { toPath: to } });
  });
}
