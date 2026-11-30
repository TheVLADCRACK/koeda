import { asc, desc, eq } from 'drizzle-orm';
import { notFound } from 'next/navigation';
import { Editor } from '@/components/admin/editor';
import { mediaBest } from '@/lib/blog';
import { db, schema } from '@/lib/db';
import type { DocNode } from '@/lib/doc';
import { env } from '@/lib/env';

export const metadata = { title: 'Éditeur' };

export default async function EditPost({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [post] = await db.select().from(schema.posts).where(eq(schema.posts.id, id)).limit(1);
  if (!post) notFound();
  const [faq, tags, cats, cover, comments, ai] = await Promise.all([
    db.select().from(schema.postFaq).where(eq(schema.postFaq.postId, id)).orderBy(asc(schema.postFaq.position)),
    db.select({ name: schema.tags.name }).from(schema.postTags).innerJoin(schema.tags, eq(schema.tags.id, schema.postTags.tagId)).where(eq(schema.postTags.postId, id)),
    db.select({ id: schema.categories.id, name: schema.categories.name }).from(schema.categories).orderBy(asc(schema.categories.position)),
    post.coverId ? db.select().from(schema.media).where(eq(schema.media.id, post.coverId)).limit(1) : Promise.resolve([]),
    db.select().from(schema.postComments).where(eq(schema.postComments.postId, id)).orderBy(desc(schema.postComments.createdAt)),
    db.select({ k: schema.integrations.key }).from(schema.integrations).where(eq(schema.integrations.key, 'ai')).limit(1),
  ]);
  return (
    <Editor
      siteHost={new URL(env().NEXT_PUBLIC_SITE_URL).host}
      categories={cats}
      aiReady={ai.length > 0 || Boolean(env().AI_API_KEY)}
      init={{
        id: post.id, title: post.title, excerpt: post.excerpt, content: post.content as DocNode, slug: post.slug, focusKeyword: post.focusKeyword ?? '', secondaryKeywords: post.secondaryKeywords,
        seoTitle: post.seoTitle ?? '', seoDescription: post.seoDescription ?? '', canonical: post.canonical ?? '', noindex: post.noindex, categoryId: post.categoryId, coverId: post.coverId,
        tags: tags.map((t) => t.name), faq: faq.map((f) => ({ question: f.question, answer: f.answer })), internalNotes: post.internalNotes ?? '', isTest: post.isTest,
        status: post.status, scheduledAt: post.scheduledAt?.toISOString() ?? null, publishedAt: post.publishedAt?.toISOString() ?? null,
        coverUrl: cover[0] ? mediaBest(cover[0]) : null, comments,
      }}
    />
  );
}
