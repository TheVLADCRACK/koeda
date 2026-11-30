import { z } from 'zod';
import { db, schema } from '@/lib/db';
import { notifyInternal } from '@/lib/email';
import { allow } from '@/lib/rate-limit';
import { clientIp } from '@/lib/request';
import { verifyTurnstile } from '@/lib/turnstile';
import { env } from '@/lib/env';

const clean = (max: number) => z.string().trim().min(1).max(max).transform((v) => v.replace(/[\u0000-\u001f\u007f]/g, ' '));
const body = z.object({
  name: clean(80), company: clean(120), city: clean(80), country: clean(60),
  whatsapp: z.string().trim().regex(/^\+?[0-9 ().-]{8,20}$/),
  drivers: clean(30),
  message: z.string().trim().max(1500).optional().transform((v) => v || null),
  kv: z.string().max(40).optional(),
  turnstile: z.string().min(1).max(2048),
});

export async function POST(req: Request) {
  const origin = req.headers.get('origin');
  if (origin && origin !== new URL(env().NEXT_PUBLIC_SITE_URL).origin && new URL(origin).host !== req.headers.get('host')) {
    return Response.json({ error: 'origin' }, { status: 403 });
  }
  const ip = await clientIp();
  if (!(await allow(`contact:${ip}`, 5, 3600))) return Response.json({ error: 'rate_limited' }, { status: 429 });
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: 'invalid', fields: Object.keys(z.flattenError(parsed.error).fieldErrors) }, { status: 400 });
  const d = parsed.data;
  if (!(await verifyTurnstile(d.turnstile, ip))) return Response.json({ error: 'captcha' }, { status: 400 });

  const [row] = await db.insert(schema.contactRequests).values({
    name: d.name, company: d.company, city: d.city, country: d.country, whatsapp: d.whatsapp.replace(/[^\d+]/g, ''), drivers: d.drivers, message: d.message, visitId: d.kv ?? null,
  }).returning({ id: schema.contactRequests.id });
  await notifyInternal(
    `Nouvelle demande de démo : ${d.company}`,
    `${d.name} (${d.company})\n${d.city}, ${d.country}\nWhatsApp : ${d.whatsapp}\nLivreurs : ${d.drivers}\n\n${d.message ?? ''}\n\n${env().NEXT_PUBLIC_SITE_URL}/blog/admin/demandes`,
  );
  return Response.json({ ok: true, id: row!.id });
}
