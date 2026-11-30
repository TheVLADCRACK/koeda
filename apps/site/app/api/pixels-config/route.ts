import { eq } from 'drizzle-orm';
import { db, schema } from '@/lib/db';

// Configuration publique des pixels (identifiants seulement, jamais les jetons d'API). Lue après consentement.
export async function GET() {
  try {
    const rows = await db.select({ platform: schema.pixels.platform, pixelId: schema.pixels.pixelId, extra: schema.pixels.extra }).from(schema.pixels).where(eq(schema.pixels.enabled, true));
    return Response.json(rows.filter((r) => r.pixelId), { headers: { 'Cache-Control': 'public, max-age=300' } });
  } catch (e) {
    console.error('[pixels] configuration illisible', (e as Error).message);
    return Response.json([]);
  }
}
