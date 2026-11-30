import { and, eq, sql } from 'drizzle-orm';
import { cookies, headers } from 'next/headers';
import { z } from 'zod';
import { sourceOf, visitorHash } from '@/lib/analytics';
import { db, schema } from '@/lib/db';
import { env } from '@/lib/env';
import { dispatchConversion } from '@/lib/pixels';
import { allow } from '@/lib/rate-limit';
import { clientIp, deviceOf, isBot } from '@/lib/request';

// Mesure d'audience (sans cookie). Toujours 204 : le navigateur n'attend rien et n'apprend rien.
const utm = z.record(z.string().max(30), z.string().max(120)).optional();
const body = z.discriminatedUnion('t', [
  z.object({ t: z.literal('pv'), path: z.string().max(300), ref: z.string().max(300).optional(), kv: z.string().max(40), utm, postId: z.uuid().optional() }),
  z.object({ t: z.literal('leave'), path: z.string().max(300), kv: z.string().max(40), ms: z.number().int().min(0).max(86_400_000), depth: z.number().int().min(0).max(100) }),
  z.object({
    t: z.literal('ev'),
    name: z.enum(['signup_click', 'whatsapp_click', 'apk_download', 'simulation', 'demo_request', 'demo_open', 'share']),
    placement: z.string().max(40).optional(), path: z.string().max(300), kv: z.string().max(40), utm, eventId: z.uuid(), postId: z.uuid().optional(),
  }),
]);
const none = () => new Response(null, { status: 204 });

export async function POST(req: Request) {
  const h = await headers();
  const ua = h.get('user-agent') ?? '';
  if (isBot(ua) || (await cookies()).get('koeda_nostats')) return none();
  const ip = await clientIp();
  if (env().ANALYTICS_EXCLUDED_IPS.split(',').map((s) => s.trim()).includes(ip)) return none();
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return none();
  const d = parsed.data;
  try {
    if (!(await allow(`collect:${ip}`, 120, 60))) return none();
    const { day, visitor } = await visitorHash(ip, ua);
    if (d.t === 'pv') {
      const { device, browser } = deviceOf(ua);
      const siteHost = new URL(env().NEXT_PUBLIC_SITE_URL).hostname;
      await db.insert(schema.analyticsPageviews).values({
        day, visitor, visitId: d.kv, path: d.path.split('?')[0]!, postId: d.postId,
        referrerHost: d.ref ? safeHost(d.ref) : null,
        source: sourceOf(d.ref, d.utm?.utm_source, siteHost),
        utmSource: d.utm?.utm_source, utmMedium: d.utm?.utm_medium, utmCampaign: d.utm?.utm_campaign,
        country: h.get('cf-ipcountry') ?? h.get('x-country-code') ?? null, device, browser,
      });
    } else if (d.t === 'leave') {
      // Met à jour la dernière page vue de cette visite pour ce chemin (durée et profondeur de lecture).
      await db.execute(sql`update ${schema.analyticsPageviews} set duration_ms = ${d.ms}, depth = ${d.depth}
        where id = (select id from ${schema.analyticsPageviews} where visit_id = ${d.kv} and path = ${d.path} and day = ${day} order by id desc limit 1)`);
    } else {
      const [first] = await db
        .select({ source: schema.analyticsPageviews.source })
        .from(schema.analyticsPageviews)
        .where(and(eq(schema.analyticsPageviews.visitId, d.kv)))
        .orderBy(schema.analyticsPageviews.id)
        .limit(1);
      await db.insert(schema.analyticsEvents).values({
        day, visitor, visitId: d.kv, name: d.name, placement: d.placement, path: d.path, postId: d.postId,
        source: first?.source ?? null, utmCampaign: d.utm?.utm_campaign, eventId: d.eventId,
      });
      // Conversions secondaires envoyées aussi par le serveur (même identifiant que le pixel du navigateur).
      if (d.name === 'whatsapp_click' || d.name === 'demo_request' || d.name === 'apk_download') {
        await dispatchConversion({ eventId: d.eventId, name: d.name === 'apk_download' ? 'Download' : 'Lead', ip, ua, url: `${env().NEXT_PUBLIC_SITE_URL}${d.path}` });
      }
    }
  } catch (e) {
    console.error('[mesure] écriture impossible', (e as Error).message);
  }
  return none();
}

function safeHost(u: string) {
  try {
    return new URL(u).hostname.slice(0, 120);
  } catch {
    return null;
  }
}
