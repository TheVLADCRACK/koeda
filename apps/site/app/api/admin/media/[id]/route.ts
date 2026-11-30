import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { adminOr401 } from '@/lib/admin';
import { db, schema } from '@/lib/db';
import { mediaUsage as usage } from '@/lib/media';
import { deleteObject } from '@/lib/storage';

const patch = z.object({ alt: z.string().trim().max(250), source: z.string().max(30), sourceUrl: z.string().max(300).nullable(), author: z.string().max(120).nullable(), license: z.string().max(120).nullable(), credit: z.string().max(200).nullable() }).partial();

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await adminOr401(req.method))) return Response.json({ error: 'Non autorisé' }, { status: 401 });
  return Response.json({ usage: await usage((await params).id) });
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await adminOr401(req.method))) return Response.json({ error: 'Non autorisé' }, { status: 401 });
  const d = patch.safeParse(await req.json().catch(() => null));
  if (!d.success) return Response.json({ error: 'Données invalides' }, { status: 400 });
  const [row] = await db.update(schema.media).set(d.data).where(eq(schema.media.id, (await params).id)).returning();
  return Response.json(row);
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await adminOr401(req.method))) return Response.json({ error: 'Non autorisé' }, { status: 401 });
  const { id } = await params;
  const used = await usage(id);
  if (used.length) return Response.json({ error: 'Image utilisée par des articles : retirez-la d’abord.', usage: used }, { status: 409 });
  const [m] = await db.delete(schema.media).where(eq(schema.media.id, id)).returning();
  if (m) await Promise.all(m.sizes.map((w) => deleteObject(`${m.key}/${w}.webp`).catch((e) => console.error('[médias] fichier non supprimé', e.message))));
  return Response.json({ ok: true });
}
