import { sql } from 'drizzle-orm';
import { z } from 'zod';
import { db, schema } from '@/lib/db';
import { allow } from '@/lib/rate-limit';
import { clientIp, isBot } from '@/lib/request';

const body = z.object({ path: z.string().startsWith('/').max(300), ref: z.string().max(300).optional() });

export async function POST(req: Request) {
  if (isBot(req.headers.get('user-agent') ?? '') || !(await allow(`404:${await clientIp()}`, 30, 60))) return new Response(null, { status: 204 });
  const d = body.safeParse(await req.json().catch(() => null));
  if (d.success) {
    await db.insert(schema.notFoundLog).values({ path: d.data.path, referrer: d.data.ref || null })
      .onConflictDoUpdate({ target: schema.notFoundLog.path, set: { hits: sql`${schema.notFoundLog.hits} + 1`, lastAt: new Date() } })
      .catch((e) => console.error('[404] journal impossible', e.message));
  }
  return new Response(null, { status: 204 });
}
