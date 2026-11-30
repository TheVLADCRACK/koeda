import 'server-only';
import { and, desc, eq } from 'drizzle-orm';
import { db, schema } from './db';
import { publicUrl } from './storage';

const r = schema.apkReleases;
export type Release = typeof r.$inferSelect;

export async function latestRelease(): Promise<Release | null> {
  try {
    const [row] = await db.select().from(r).where(eq(r.status, 'published')).orderBy(desc(r.versionCode)).limit(1);
    return row ?? null;
  } catch (e) {
    console.error('[apk] lecture impossible', (e as Error).message);
    return null;
  }
}

export async function releaseHistory(limit = 5) {
  return db.select().from(r).where(and(eq(r.status, 'published'))).orderBy(desc(r.versionCode)).limit(limit);
}

export const apkFileName = (v: string) => `koeda-livreur-${v}.apk`;
export const apkUrl = (rel: Pick<Release, 'key'>) => publicUrl(rel.key);
export const humanSize = (b: number) => `${(b / 1024 / 1024).toFixed(1).replace('.', ',')} Mo`;
