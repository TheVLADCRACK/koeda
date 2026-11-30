import { eq } from 'drizzle-orm';
import { notFound, permanentRedirect } from 'next/navigation';
import { PostGrid } from '@/components/blog/post-card';
import { listPosts } from '@/lib/blog';
import { db, schema } from '@/lib/db';
import { jsonLd, pageMeta } from '@/lib/seo';
import { SITE_URL } from '@/lib/site';

export const revalidate = 3600;
const find = async (slug: string) => (await db.select().from(schema.authors).where(eq(schema.authors.slug, slug)).limit(1))[0];

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const a = await find((await params).slug);
  if (!a) return { robots: { index: false } };
  return pageMeta('fr', `/blog/auteur/${a.slug}`, `${a.name}, auteur`, a.bio || `Les articles de ${a.name} sur le blog Koeda.`, { translated: false });
}

export default async function Author({ params }: { params: Promise<{ lang: string; slug: string }> }) {
  const { lang, slug } = await params;
  if (lang === 'en') permanentRedirect(`/blog/auteur/${slug}`);
  const a = await find(slug);
  if (!a) notFound();
  const { rows } = await listPosts({ author: slug, page: 1 });
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd({ '@context': 'https://schema.org', '@type': 'Person', name: a.name, jobTitle: a.role ?? undefined, description: a.bio ?? undefined, url: `${SITE_URL}/blog/auteur/${a.slug}`, sameAs: a.sameAs, worksFor: { '@id': `${SITE_URL}/#org` } })} />
      <section className="page-head">
        <div className="wrap author-head">
          <span className="av-l">{a.name.slice(0, 1)}</span>
          <div><h1 className="h-display">{a.name}</h1>{a.role && <p className="muted">{a.role}</p>}{a.bio && <p className="lead">{a.bio}</p>}</div>
        </div>
      </section>
      <section className="sec" style={{ paddingTop: 32 }}><div className="wrap">{rows.length ? <PostGrid posts={rows} /> : <p className="empty">Aucun article pour le moment.</p>}</div></section>
    </>
  );
}
