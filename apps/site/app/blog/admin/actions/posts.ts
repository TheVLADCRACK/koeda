'use server';

import { and, desc, eq, ne, sql } from 'drizzle-orm';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { requireAdmin, type Admin } from '@/lib/admin';
import { revalidateBlog } from '@/lib/blog';
import { db, schema } from '@/lib/db';
import { plainText, readingMinutes, slugify, wordCount, type DocNode } from '@/lib/doc';
import { env } from '@/lib/env';
import { indexNow } from '@/lib/indexnow';
import { moveRedirect } from '@/lib/redirects';
import { seoChecks, seoScore } from '@/lib/seo-score';

const p = schema.posts;

/** Auteur lié à l'administrateur (créé à la première utilisation, modifiable dans Compte). */
export async function ensureAuthor(a: Admin) {
  const [found] = await db.select({ id: schema.authors.id }).from(schema.authors).where(eq(schema.authors.userId, a.email)).limit(1);
  if (found) return found.id;
  const name = a.name.includes('@') ? a.name.split('@')[0]! : a.name;
  const [row] = await db.insert(schema.authors).values({ userId: a.email, name, slug: `${slugify(name) || 'auteur'}-${Math.random().toString(36).slice(2, 6)}` }).returning({ id: schema.authors.id });
  return row!.id;
}

export async function createPost() {
  const a = await requireAdmin();
  const authorId = await ensureAuthor(a);
  const [row] = await db.insert(p).values({ title: 'Nouvel article', slug: `brouillon-${Date.now().toString(36)}`, authorId }).returning({ id: p.id });
  redirect(`/blog/admin/articles/${row!.id}`);
}

const node: z.ZodType<DocNode> = z.lazy(() =>
  z.object({ type: z.string().max(40), attrs: z.record(z.string(), z.unknown()).optional(), content: z.array(node).max(5000).optional(), text: z.string().max(20000).optional(), marks: z.array(z.object({ type: z.string().max(30), attrs: z.record(z.string(), z.unknown()).optional() })).max(10).optional() }),
);
const input = z.object({
  id: z.uuid(),
  title: z.string().trim().min(1).max(200),
  excerpt: z.string().trim().max(400),
  content: node,
  slug: z.string().trim().max(120),
  focusKeyword: z.string().trim().max(80),
  secondaryKeywords: z.array(z.string().trim().max(80)).max(10),
  seoTitle: z.string().trim().max(80),
  seoDescription: z.string().trim().max(200),
  canonical: z.union([z.url().max(300), z.literal('')]),
  noindex: z.boolean(),
  categoryId: z.uuid().nullable(),
  coverId: z.uuid().nullable(),
  tags: z.array(z.string().trim().min(1).max(40)).max(12),
  faq: z.array(z.object({ question: z.string().trim().min(1).max(250), answer: z.string().trim().min(1).max(1500) })).max(15),
  internalNotes: z.string().max(4000),
  isTest: z.boolean(),
});
export type PostInput = z.infer<typeof input>;

/** Enregistre (brouillon automatique ou enregistrement manuel). Retourne le score SEO et l'adresse finale. */
export async function savePost(raw: PostInput, mode: 'auto' | 'manual' = 'auto') {
  const a = await requireAdmin();
  const d = input.parse(raw);
  if (JSON.stringify(d.content).length > 600_000) throw new Error('Article trop volumineux');
  const [old] = await db.select().from(p).where(eq(p.id, d.id)).limit(1);
  if (!old) throw new Error('Article introuvable');

  let slug = slugify(d.slug || d.title) || old.slug;
  if (slug === 'admin') slug = 'admin-article';
  const clash = await db.select({ id: p.id }).from(p).where(and(eq(p.lang, old.lang), eq(p.slug, slug), ne(p.id, d.id))).limit(1);
  if (clash.length) slug = `${slug}-${d.id.slice(0, 4)}`;

  const text = plainText(d.content);
  const words = wordCount(text);
  const score = seoScore(seoChecks({ ...d, slug, faqCount: d.faq.length, hasCover: Boolean(d.coverId), siteHost: new URL(env().NEXT_PUBLIC_SITE_URL).host }));

  await db.transaction(async (tx) => {
    await tx.update(p).set({
      title: d.title, excerpt: d.excerpt, content: d.content, slug, focusKeyword: d.focusKeyword || null, secondaryKeywords: d.secondaryKeywords.filter(Boolean),
      seoTitle: d.seoTitle || null, seoDescription: d.seoDescription || null, canonical: d.canonical || null, noindex: d.noindex,
      categoryId: d.categoryId, coverId: d.coverId, internalNotes: d.internalNotes || null, isTest: d.isTest,
      wordCount: words, readingMinutes: readingMinutes(words), seoScore: score, searchText: text.slice(0, 20000), updatedAt: new Date(),
    }).where(eq(p.id, d.id));

    await tx.delete(schema.postFaq).where(eq(schema.postFaq.postId, d.id));
    if (d.faq.length) await tx.insert(schema.postFaq).values(d.faq.map((f, i) => ({ postId: d.id, position: i, question: f.question, answer: f.answer })));

    await tx.delete(schema.postTags).where(eq(schema.postTags.postId, d.id));
    for (const name of new Set(d.tags)) {
      const tslug = slugify(name);
      if (!tslug || tslug === 'admin') continue;
      const [tag] = await tx.insert(schema.tags).values({ lang: old.lang, slug: tslug, name }).onConflictDoUpdate({ target: [schema.tags.lang, schema.tags.slug], set: { name } }).returning({ id: schema.tags.id });
      await tx.insert(schema.postTags).values({ postId: d.id, tagId: tag!.id }).onConflictDoNothing();
    }

    // Version : à chaque enregistrement manuel, sinon au plus une toutes les 10 minutes.
    const [last] = await tx.select({ at: schema.postRevisions.createdAt }).from(schema.postRevisions).where(eq(schema.postRevisions.postId, d.id)).orderBy(desc(schema.postRevisions.createdAt)).limit(1);
    if (mode === 'manual' || !last || Date.now() - last.at.getTime() > 10 * 60_000) {
      await tx.insert(schema.postRevisions).values({ postId: d.id, snapshot: { ...d, slug }, authorEmail: a.email });
    }
  });

  // Adresse modifiée d'un article déjà publié : redirection 301 automatique, sans chaîne.
  if (old.status === 'published' && old.slug !== slug) {
    await moveRedirect(`/blog/${old.slug}`, `/blog/${slug}`);
  }
  if (old.status === 'published') {
    revalidateBlog(slug);
    if (mode === 'manual') await indexNow([`/blog/${slug}`]);
  }
  return { slug, score, words, savedAt: new Date().toISOString() };
}

export async function setStatus(id: string, action: 'publish' | 'schedule' | 'draft' | 'archive', at?: string) {
  const a = await requireAdmin();
  const [post] = await db.select().from(p).where(eq(p.id, id)).limit(1);
  if (!post) throw new Error('Article introuvable');
  const comments = await db.select({ n: sql<number>`count(*)::int` }).from(schema.postComments).where(and(eq(schema.postComments.postId, id), sql`${schema.postComments.resolvedAt} is null`));
  if ((action === 'publish' || action === 'schedule') && (comments[0]?.n ?? 0) > 0) return { error: 'Des commentaires de relecture ne sont pas résolus.' };
  if (action === 'publish') await db.update(p).set({ status: 'published', publishedAt: post.publishedAt ?? new Date(), scheduledAt: null, updatedAt: new Date() }).where(eq(p.id, id));
  else if (action === 'schedule') {
    const when = at ? new Date(at) : null;
    if (!when || Number.isNaN(when.getTime()) || when.getTime() < Date.now() + 60_000) return { error: 'Choisissez une date future.' };
    await db.update(p).set({ status: 'scheduled', scheduledAt: when, publishedAt: when, updatedAt: new Date() }).where(eq(p.id, id));
  } else await db.update(p).set({ status: action === 'archive' ? 'archived' : 'draft', updatedAt: new Date() }).where(eq(p.id, id));
  await db.insert(schema.postRevisions).values({ postId: id, snapshot: { event: action, at: at ?? null }, authorEmail: a.email });
  revalidateBlog(post.slug);
  if (action === 'publish') await indexNow([`/blog/${post.slug}`, '/blog']);
  return { ok: true };
}

export async function duplicatePost(id: string) {
  const a = await requireAdmin();
  const [src] = await db.select().from(p).where(eq(p.id, id)).limit(1);
  if (!src) return;
  const rest = Object.fromEntries(Object.entries(src).filter(([k]) => !['id', 'createdAt', 'updatedAt', 'publishedAt', 'scheduledAt'].includes(k))) as Omit<typeof src, 'id' | 'createdAt' | 'updatedAt' | 'publishedAt' | 'scheduledAt'>;
  const [row] = await db.insert(p).values({ ...rest, title: `${src.title} (copie)`, slug: `${src.slug}-copie-${Date.now().toString(36)}`, status: 'draft', authorId: src.authorId ?? (await ensureAuthor(a)) }).returning({ id: p.id });
  const faq = await db.select().from(schema.postFaq).where(eq(schema.postFaq.postId, id));
  if (faq.length) await db.insert(schema.postFaq).values(faq.map((f) => ({ postId: row!.id, position: f.position, question: f.question, answer: f.answer })));
  redirect(`/blog/admin/articles/${row!.id}`);
}

export async function deletePost(id: string) {
  await requireAdmin();
  const [post] = await db.delete(p).where(eq(p.id, id)).returning({ slug: p.slug, status: p.status });
  if (post?.status === 'published') revalidateBlog(post.slug);
  redirect('/blog/admin/articles');
}

export async function revisions(postId: string) {
  await requireAdmin();
  return db.select().from(schema.postRevisions).where(eq(schema.postRevisions.postId, postId)).orderBy(desc(schema.postRevisions.createdAt)).limit(50);
}

/** Articles qui visent déjà le même mot-clé principal (cannibalisation). */
export async function cannibalization(postId: string, keyword: string) {
  await requireAdmin();
  const k = keyword.trim().toLowerCase();
  if (k.length < 3) return [];
  return db.select({ id: p.id, title: p.title, slug: p.slug, status: p.status }).from(p).where(and(ne(p.id, postId), sql`lower(${p.focusKeyword}) = ${k}`)).limit(5);
}

/** Suggestions de liens internes : articles publiés qui partagent des mots-clés avec le texte en cours. */
export async function linkSuggestions(postId: string, keywords: string[]) {
  await requireAdmin();
  const words = keywords.map((w) => w.trim().toLowerCase()).filter((w) => w.length > 3).slice(0, 8);
  if (!words.length) return [];
  const score = sql<number>`(${sql.join(words.map((w) => sql`(case when lower(${p.title} || ' ' || coalesce(${p.focusKeyword}, '') || ' ' || ${p.excerpt}) like ${`%${w}%`} then 1 else 0 end)`), sql` + `)})`;
  return db.select({ title: p.title, slug: p.slug, score }).from(p).where(and(ne(p.id, postId), eq(p.status, 'published'))).orderBy(desc(score)).limit(6).then((r) => r.filter((x) => Number(x.score) > 0));
}

export async function addComment(postId: string, quote: string, body: string) {
  const a = await requireAdmin();
  await db.insert(schema.postComments).values({ postId, quote: quote.slice(0, 500), body: body.slice(0, 2000), authorEmail: a.email });
  return db.select().from(schema.postComments).where(eq(schema.postComments.postId, postId)).orderBy(desc(schema.postComments.createdAt));
}

export async function resolveComment(id: string, postId: string) {
  await requireAdmin();
  await db.update(schema.postComments).set({ resolvedAt: new Date() }).where(eq(schema.postComments.id, id));
  return db.select().from(schema.postComments).where(eq(schema.postComments.postId, postId)).orderBy(desc(schema.postComments.createdAt));
}
