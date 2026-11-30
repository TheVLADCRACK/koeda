import { desc } from 'drizzle-orm';
import { published } from '@/lib/blog';
import { db, schema } from '@/lib/db';
import { SITE_URL } from '@/lib/site';

export const revalidate = 3600;
const esc = (s: string) => s.replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[c]!);

export async function GET() {
  const rows = await db.select({ slug: schema.posts.slug, title: schema.posts.title, excerpt: schema.posts.excerpt, publishedAt: schema.posts.publishedAt }).from(schema.posts).where(published()).orderBy(desc(schema.posts.publishedAt)).limit(30).catch(() => []);
  const items = rows.map((p) => `<item><title>${esc(p.title)}</title><link>${SITE_URL}/blog/${p.slug}</link><guid isPermaLink="true">${SITE_URL}/blog/${p.slug}</guid><pubDate>${p.publishedAt?.toUTCString()}</pubDate><description>${esc(p.excerpt)}</description></item>`).join('');
  const xml = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>Le blog Koeda</title><link>${SITE_URL}/blog</link><atom:link href="${SITE_URL}/blog/rss.xml" rel="self" type="application/rss+xml"/><description>Conseils pratiques pour les agences de livraison en Afrique.</description><language>fr</language>${items}</channel></rss>`;
  return new Response(xml, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } });
}
