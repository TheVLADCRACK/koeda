import { asc, eq } from 'drizzle-orm';
import { notFound } from 'next/navigation';
import { PostBody } from '@/components/blog/post-body';
import { Faq } from '@/components/sections/faq';
import { requireAdmin } from '@/lib/admin';
import { mediaBest, mediaByIds } from '@/lib/blog';
import { db, schema } from '@/lib/db';
import { walk, type DocNode } from '@/lib/doc';

export const metadata = { title: 'Aperçu' };

/** Aperçu d'un article quel que soit son statut (admin seulement, jamais indexé). */
export default async function Preview({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const [post] = await db.select().from(schema.posts).where(eq(schema.posts.id, id)).limit(1);
  if (!post) notFound();
  const doc = post.content as DocNode;
  const ids: string[] = [];
  walk(doc, (n) => n.type === 'image' && typeof n.attrs?.mediaId === 'string' && ids.push(n.attrs.mediaId));
  const [media, faq, cover] = await Promise.all([
    mediaByIds(ids),
    db.select().from(schema.postFaq).where(eq(schema.postFaq.postId, id)).orderBy(asc(schema.postFaq.position)),
    post.coverId ? db.select().from(schema.media).where(eq(schema.media.id, post.coverId)) : Promise.resolve([]),
  ]);
  return (
    <div style={{ background: '#fff' }}>
      <div className="wrap post-narrow" style={{ padding: '24px 16px' }}>
        <p className="banner info">Aperçu : {post.status === 'published' ? 'article publié' : 'non publié'}</p>
        <h1 className="h-display post-title">{post.title}</h1>
        <p className="lead">{post.excerpt}</p>
        {cover[0] && <img src={mediaBest(cover[0])} alt={cover[0].alt} style={{ width: '100%', borderRadius: 20, margin: '20px 0' }} />}
        <PostBody doc={doc} media={media} postId={post.id} />
        {faq.length > 0 && <div className="post-faq"><h2>Questions fréquentes</h2><Faq items={faq.map((f) => ({ q: f.question, a: f.answer }))} /></div>}
      </div>
    </div>
  );
}
