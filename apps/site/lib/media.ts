import 'server-only';
import { desc, sql } from 'drizzle-orm';
import { mediaBest } from './blog';
import { db, schema } from './db';

/** Articles qui utilisent l'image (couverture ou contenu). */
export const mediaUsage = (id: string) =>
  db.select({ id: schema.posts.id, title: schema.posts.title }).from(schema.posts)
    .where(sql`${schema.posts.coverId} = ${id} or ${schema.posts.content}::text like ${`%"mediaId":"${id}"%`}`);

export async function mediaList(opts: { q?: string; noAlt?: boolean } = {}) {
  const rows = await db.select().from(schema.media)
    .where(sql`(${opts.q ? sql`${schema.media.alt} ilike ${`%${opts.q}%`} or ${schema.media.originalName} ilike ${`%${opts.q}%`}` : sql`true`}) and (${opts.noAlt ? sql`${schema.media.alt} = ''` : sql`true`})`)
    .orderBy(desc(schema.media.createdAt)).limit(300);
  return rows.map((m) => ({ ...m, url: mediaBest(m), thumb: mediaBest(m, 400) }));
}
