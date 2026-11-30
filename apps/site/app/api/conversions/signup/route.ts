import { and, asc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { verifyConversion } from '@/lib/conversion-sig';
import { db, schema } from '@/lib/db';
import { env } from '@/lib/env';
import { dispatchConversion } from '@/lib/pixels';
import { allow } from '@/lib/rate-limit';
import { clientIp } from '@/lib/request';

// Inscription réellement créée, confirmée par l'app (serveur à serveur, signée). Voir docs/site/CONVERSIONS.md.
const body = z.object({
  eventId: z.string().min(8).max(80),
  kv: z.string().regex(/^[a-f0-9]{32}$/).nullable().optional(),
  occurredAt: z.iso.datetime(),
  plan: z.enum(['essentiel', 'pro', 'business']).nullable().optional(),
  country: z.string().regex(/^[A-Z]{2}$/).nullable().optional(),
});

export async function POST(req: Request) {
  if (!(await allow(`conv:${await clientIp()}`, 60, 60))) return Response.json({ error: 'rate_limited' }, { status: 429 });
  const raw = await req.text();
  if (raw.length > 2000) return Response.json({ error: 'too_large' }, { status: 413 });
  if (!verifyConversion(env().SITE_CONVERSION_SECRET, req.headers.get('x-koeda-timestamp'), req.headers.get('x-koeda-signature'), raw)) {
    return Response.json({ error: 'invalid_signature' }, { status: 401 });
  }
  const parsed = body.safeParse(JSON.parse(raw));
  if (!parsed.success) return Response.json({ error: 'invalid_body' }, { status: 400 });
  const d = parsed.data;

  // Rattachement à la visite d'origine : première page vue et clic d'inscription de ce kv.
  let path: string | null = null, source: string | null = null, campaign: string | null = null, postId: string | null = null, placement: string | null = null;
  if (d.kv) {
    const [pv] = await db.select().from(schema.analyticsPageviews).where(eq(schema.analyticsPageviews.visitId, d.kv)).orderBy(asc(schema.analyticsPageviews.id)).limit(1);
    const [click] = await db.select().from(schema.analyticsEvents).where(and(eq(schema.analyticsEvents.visitId, d.kv), eq(schema.analyticsEvents.name, 'signup_click'))).orderBy(asc(schema.analyticsEvents.id)).limit(1);
    path = click?.path ?? pv?.path ?? null;
    source = pv?.source ?? null;
    campaign = pv?.utmCampaign ?? null;
    postId = click?.postId ?? pv?.postId ?? null;
    placement = click?.placement ?? null;
  }
  const inserted = await db
    .insert(schema.conversionEvents)
    .values({ eventId: d.eventId, name: 'CompleteRegistration', visitId: d.kv ?? null, plan: d.plan ?? null, country: d.country ?? null, path, source, utmCampaign: campaign, postId, placement, occurredAt: new Date(d.occurredAt) })
    .onConflictDoNothing()
    .returning({ id: schema.conversionEvents.id });
  if (!inserted.length) return Response.json({ ok: true, duplicate: true }); // rejeu : déjà enregistré, rien de plus

  await dispatchConversion({ eventId: d.eventId, name: 'CompleteRegistration', plan: d.plan ?? undefined, country: d.country ?? undefined, at: new Date(d.occurredAt), url: `${env().NEXT_PUBLIC_SITE_URL}${path ?? '/'}` });
  return Response.json({ ok: true });
}
