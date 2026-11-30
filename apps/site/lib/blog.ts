import 'server-only';
import { and, asc, count, desc, eq, ilike, inArray, isNotNull, lte, ne, or, sql } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { db, schema } from './db';
import { publicUrl } from './storage';

const p = schema.posts;
export const PAGE_SIZE = 12;
export const published = (lang = 'fr') => and(eq(p.lang, lang), eq(p.status, 'published'), lte(p.publishedAt, sql`now()`));

export type Media = typeof schema.media.$inferSelect;
export const mediaUrl = (m: Pick<Media, 'key'>, w: number) => publicUrl(`${m.key}/${w}.webp`);
export const mediaSrcSet = (m: Pick<Media, 'key' | 'sizes'>) => m.sizes.map((w) => `${mediaUrl(m, w)} ${w}w`).join(', ');
export const mediaBest = (m: Pick<Media, 'key' | 'sizes'>, max = 1200) => mediaUrl(m, [...m.sizes].sort((a, b) => a - b).filter((w) => w <= max).pop() ?? m.sizes[0]!);

const card = {
  id: p.id, slug: p.slug, title: p.title, excerpt: p.excerpt, publishedAt: p.publishedAt, updatedAt: p.updatedAt, readingMinutes: p.readingMinutes,
  categoryName: schema.categories.name, categorySlug: schema.categories.slug, authorName: schema.authors.name,
  cover: { key: schema.media.key, sizes: schema.media.sizes, alt: schema.media.alt, width: schema.media.width, height: schema.media.height },
};

export async function listPosts(opts: { lang?: string; page?: number; category?: string; tag?: string; author?: string; q?: string }) {
  const lang = opts.lang ?? 'fr';
  const conds = [published(lang)];
  if (opts.category) conds.push(eq(schema.categories.slug, opts.category));
  if (opts.author) conds.push(eq(schema.authors.slug, opts.author));
  if (opts.tag) conds.push(inArray(p.id, db.select({ id: schema.postTags.postId }).from(schema.postTags).innerJoin(schema.tags, eq(schema.tags.id, schema.postTags.tagId)).where(eq(schema.tags.slug, opts.tag))));
  if (opts.q) {
    const like = `%${opts.q.replace(/[%_\\]/g, '\\$&').slice(0, 80)}%`;
    conds.push(or(ilike(p.title, like), ilike(p.excerpt, like), ilike(p.searchText, like))!);
  }
  const where = and(...conds);
  const page = Math.max(1, opts.page ?? 1);
  const base = () =>
    db.select(card).from(p)
      .leftJoin(schema.categories, eq(schema.categories.id, p.categoryId))
      .leftJoin(schema.authors, eq(schema.authors.id, p.authorId))
      .leftJoin(schema.media, eq(schema.media.id, p.coverId));
  const [rows, [total]] = await Promise.all([
    base().where(where).orderBy(desc(p.publishedAt)).limit(PAGE_SIZE).offset((page - 1) * PAGE_SIZE),
    db.select({ n: count() }).from(p).leftJoin(schema.categories, eq(schema.categories.id, p.categoryId)).leftJoin(schema.authors, eq(schema.authors.id, p.authorId)).where(where),
  ]);
  return { rows, total: total?.n ?? 0, page, pages: Math.max(1, Math.ceil((total?.n ?? 0) / PAGE_SIZE)) };
}
export type PostCard = Awaited<ReturnType<typeof listPosts>>['rows'][number];

export async function getPost(slug: string, lang = 'fr') {
  const [row] = await db
    .select({ post: p, category: schema.categories, author: schema.authors, cover: schema.media })
    .from(p)
    .leftJoin(schema.categories, eq(schema.categories.id, p.categoryId))
    .leftJoin(schema.authors, eq(schema.authors.id, p.authorId))
    .leftJoin(schema.media, eq(schema.media.id, p.coverId))
    .where(and(published(lang), eq(p.slug, slug)))
    .limit(1);
  if (!row) return null;
  const [faq, tags] = await Promise.all([
    db.select().from(schema.postFaq).where(eq(schema.postFaq.postId, row.post.id)).orderBy(asc(schema.postFaq.position)),
    db.select({ slug: schema.tags.slug, name: schema.tags.name }).from(schema.postTags).innerJoin(schema.tags, eq(schema.tags.id, schema.postTags.tagId)).where(eq(schema.postTags.postId, row.post.id)),
  ]);
  return { ...row, faq, tags };
}

export async function relatedPosts(postId: string, categoryId: string | null, lang = 'fr') {
  return db
    .select(card)
    .from(p)
    .leftJoin(schema.categories, eq(schema.categories.id, p.categoryId))
    .leftJoin(schema.authors, eq(schema.authors.id, p.authorId))
    .leftJoin(schema.media, eq(schema.media.id, p.coverId))
    .where(and(published(lang), ne(p.id, postId)))
    .orderBy(sql`(${p.categoryId} is not distinct from ${categoryId}) desc`, desc(p.publishedAt))
    .limit(3);
}

export async function categoriesWithCounts(lang = 'fr') {
  return db
    .select({ id: schema.categories.id, slug: schema.categories.slug, name: schema.categories.name, description: schema.categories.description, intro: schema.categories.intro, seoTitle: schema.categories.seoTitle, seoDescription: schema.categories.seoDescription, updatedAt: schema.categories.updatedAt, n: sql<number>`count(${p.id}) filter (where ${p.status} = 'published' and ${p.publishedAt} <= now())::int` })
    .from(schema.categories)
    .leftJoin(p, eq(p.categoryId, schema.categories.id))
    .where(eq(schema.categories.lang, lang))
    .groupBy(schema.categories.id)
    .orderBy(asc(schema.categories.position), asc(schema.categories.name));
}

/** Étiquettes indexables : au moins 3 articles publiés (sinon noindex et absentes du sitemap). */
export async function tagsWithCounts(lang = 'fr') {
  return db
    .select({ slug: schema.tags.slug, name: schema.tags.name, n: sql<number>`count(${p.id})::int` })
    .from(schema.tags)
    .leftJoin(schema.postTags, eq(schema.postTags.tagId, schema.tags.id))
    .leftJoin(p, and(eq(p.id, schema.postTags.postId), eq(p.status, 'published'), lte(p.publishedAt, sql`now()`)))
    .where(eq(schema.tags.lang, lang))
    .groupBy(schema.tags.id);
}

export async function mediaByIds(ids: string[]) {
  if (!ids.length) return new Map<string, Media>();
  const rows = await db.select().from(schema.media).where(inArray(schema.media.id, ids));
  return new Map(rows.map((m) => [m.id, m]));
}

/** Publie les articles programmés dont l'heure est passée. */
export async function publishDue() {
  const rows = await db.update(p).set({ status: 'published', publishedAt: sql`coalesce(${p.scheduledAt}, now())`, updatedAt: new Date() })
    .where(and(eq(p.status, 'scheduled'), isNotNull(p.scheduledAt), lte(p.scheduledAt, sql`now()`)))
    .returning({ slug: p.slug });
  if (rows.length) revalidateBlog();
  return rows.length;
}

/** Après publication ou modification : pages du blog, sitemap, flux et fichiers pour les moteurs IA. */
export function revalidateBlog(slug?: string) {
  revalidatePath('/[lang]/blog', 'layout');
  if (slug) revalidatePath(`/fr/blog/${slug}`);
  for (const path of ['/sitemap.xml', '/blog/rss.xml', '/llms.txt', '/llms-full.txt', '/fr', '/en']) revalidatePath(path);
}
