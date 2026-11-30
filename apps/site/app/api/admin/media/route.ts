import { randomUUID } from 'node:crypto';
import { adminOr401 } from '@/lib/admin';
import { db, schema } from '@/lib/db';
import { MAX_IMAGE_BYTES, processImage, sniffImage } from '@/lib/images';
import { allow } from '@/lib/rate-limit';
import { mediaBest } from '@/lib/blog';
import { mediaList } from '@/lib/media';
import { putObject } from '@/lib/storage';

// Envoi d'une image de la médiathèque : type réel vérifié, 8 Mo max, WebP en plusieurs tailles, nom réécrit.
export async function POST(req: Request) {
  const a = await adminOr401(req.method);
  if (!a) return Response.json({ error: 'Non autorisé' }, { status: 401 });
  if (!(await allow(`upload:${a.email}`, 60, 3600))) return Response.json({ error: "Trop d'envois, patientez." }, { status: 429 });
  const form = await req.formData().catch(() => null);
  const file = form?.get('file');
  if (!(file instanceof File)) return Response.json({ error: 'Aucun fichier' }, { status: 400 });
  if (file.size > MAX_IMAGE_BYTES) return Response.json({ error: 'Image trop lourde (8 Mo maximum).' }, { status: 413 });
  const buf = Buffer.from(await file.arrayBuffer());
  if (!sniffImage(buf)) return Response.json({ error: 'Formats acceptés : JPG, PNG, WebP, AVIF.' }, { status: 415 });
  let img: Awaited<ReturnType<typeof processImage>>;
  try {
    img = await processImage(buf);
  } catch {
    return Response.json({ error: 'Image illisible ou corrompue.' }, { status: 422 });
  }
  const id = randomUUID();
  const key = `media/${id}`;
  await Promise.all(img.files.map((f) => putObject(`${key}/${f.w}.webp`, f.data, 'image/webp')));
  const str = (k: string, max: number) => String(form?.get(k) ?? '').trim().slice(0, max) || null;
  const [row] = await db.insert(schema.media).values({
    id, key, width: img.width, height: img.height, sizes: img.sizes, bytes: img.files.reduce((s, f) => s + f.data.length, 0),
    alt: str('alt', 250) ?? '', source: str('source', 30) ?? 'personnelle', sourceUrl: str('sourceUrl', 300), author: str('author', 120), license: str('license', 120), credit: str('credit', 200),
    originalName: file.name.slice(0, 120),
  }).returning();
  return Response.json({ ...row, url: mediaBest(row!), thumb: mediaBest(row!, 400) });
}

export async function GET(req: Request) {
  if (!(await adminOr401(req.method))) return Response.json({ error: 'Non autorisé' }, { status: 401 });
  const u = new URL(req.url).searchParams;
  return Response.json(await mediaList({ q: u.get('q')?.slice(0, 80) || undefined, noAlt: u.get('noalt') === '1' }));
}
