import 'server-only';
import { and, eq, lte, sql } from 'drizzle-orm';
import { LEGAL } from '@/content/legal';
import { db, schema } from './db';
import { href, SITE_URL } from './site';

// Pages publiques indexables. Exclues : admin, API, maintenance, affiliés, téléchargement, étiquettes pauvres.
export const PAGES = ['/', '/fonctionnalites', '/tarifs', '/comment-ca-marche', '/simulateur', '/livreur', '/aide', '/contact', '/a-propos'];
const BUILT = new Date(process.env.BUILD_TIME ?? Date.now()).toISOString();

const xmlEscape = (s: string) => s.replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[c]!);

type Url = { loc: string; lastmod?: string; alt?: { fr: string; en: string } };
export function urlset(urls: Url[]) {
  const body = urls.map((u) => `<url><loc>${xmlEscape(u.loc)}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}${u.alt ? `<xhtml:link rel="alternate" hreflang="fr" href="${xmlEscape(u.alt.fr)}"/><xhtml:link rel="alternate" hreflang="en" href="${xmlEscape(u.alt.en)}"/><xhtml:link rel="alternate" hreflang="x-default" href="${xmlEscape(u.alt.fr)}"/>` : ''}</url>`).join('');
  return `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${body}</urlset>`;
}

export async function pageUrls(): Promise<Url[]> {
  const out: Url[] = [];
  for (const p of PAGES) {
    const alt = { fr: `${SITE_URL}${href('fr', p)}`, en: `${SITE_URL}${href('en', p)}` };
    out.push({ loc: alt.fr, lastmod: BUILT, alt }, { loc: alt.en, lastmod: BUILT, alt });
  }
  for (const k of Object.keys(LEGAL)) out.push({ loc: `${SITE_URL}/legal/${k}`, lastmod: BUILT });
  return out;
}

export async function postUrls(): Promise<Url[]> {
  const p = schema.posts;
  const rows = await db.select({ slug: p.slug, updatedAt: p.updatedAt }).from(p).where(and(eq(p.status, 'published'), lte(p.publishedAt, sql`now()`), eq(p.noindex, false), eq(p.lang, 'fr')));
  const last = rows.reduce((m, r) => (r.updatedAt > m ? r.updatedAt : m), new Date(0));
  return [{ loc: `${SITE_URL}/blog`, lastmod: rows.length ? last.toISOString() : BUILT }, ...rows.map((r) => ({ loc: `${SITE_URL}/blog/${r.slug}`, lastmod: r.updatedAt.toISOString() }))];
}

export async function taxonomyUrls(): Promise<Url[]> {
  const p = schema.posts;
  const cats = await db.select({ slug: schema.categories.slug, last: sql<Date>`max(${p.updatedAt})` }).from(schema.categories)
    .innerJoin(p, and(eq(p.categoryId, schema.categories.id), eq(p.status, 'published'))).groupBy(schema.categories.slug);
  const tags = await db.select({ slug: schema.tags.slug, n: sql<number>`count(*)::int` }).from(schema.tags)
    .innerJoin(schema.postTags, eq(schema.postTags.tagId, schema.tags.id)).innerJoin(p, and(eq(p.id, schema.postTags.postId), eq(p.status, 'published'))).groupBy(schema.tags.slug);
  const authors = await db.selectDistinct({ slug: schema.authors.slug }).from(schema.authors).innerJoin(p, and(eq(p.authorId, schema.authors.id), eq(p.status, 'published')));
  return [
    ...cats.map((c) => ({ loc: `${SITE_URL}/blog/categorie/${c.slug}`, lastmod: new Date(c.last).toISOString() })),
    ...tags.filter((t) => t.n >= 3).map((t) => ({ loc: `${SITE_URL}/blog/etiquette/${t.slug}` })),
    ...authors.map((a) => ({ loc: `${SITE_URL}/blog/auteur/${a.slug}` })),
  ];
}

export const xml = (body: string) => new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=600, s-maxage=3600' } });
