import 'server-only';
import { sql } from 'drizzle-orm';
import { db, schema } from './db';

/** Fenêtre fixe en base : true si l'appel est autorisé. Une seule requête (upsert atomique). */
export async function allow(key: string, max: number, windowSec: number) {
  const rows = await db.execute<{ count: number }>(sql`
    insert into ${schema.rateLimits} (key, count, reset_at) values (${key}, 1, now() + make_interval(secs => ${windowSec}))
    on conflict (key) do update set
      count = case when ${schema.rateLimits.resetAt} < now() then 1 else ${schema.rateLimits.count} + 1 end,
      reset_at = case when ${schema.rateLimits.resetAt} < now() then now() + make_interval(secs => ${windowSec}) else ${schema.rateLimits.resetAt} end
    returning count`);
  return Number(rows.rows[0]?.count ?? 0) <= max;
}

export async function failures(key: string) {
  const r = await db.execute<{ count: number }>(sql`select count from ${schema.rateLimits} where key = ${key} and reset_at > now()`);
  return Number(r.rows[0]?.count ?? 0);
}

export async function clear(key: string) {
  await db.execute(sql`delete from ${schema.rateLimits} where key = ${key}`);
}
