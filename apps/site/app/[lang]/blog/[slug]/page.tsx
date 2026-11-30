import { eq } from 'drizzle-orm';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import { PostBody } from '@/components/blog/post-body';
import { PostCard } from '@/components/blog/post-card';
import { Share } from '@/components/blog/share';
import { Faq } from '@/components/sections/faq';
import { getPost, mediaBest, mediaByIds, relatedPosts } from '@/lib/blog';
import { db, schema } from '@/lib/db';
import { headings, walk, type DocNode } from '@/lib/doc';
import { redirectIfKnown } from '@/lib/redirects';
import { breadcrumbLd, faqLd, jsonLd } from '@/lib/seo';
import { SITE_URL } from '@/lib/site';

export const revalidate = 3600;
export const dynamicParams = true;

export async function generateStaticParams({ params }: { params: { lang: string } }) {
  if (params.lang !== 'fr') return [];
  try {
    const rows = await db.select({ slug: schema.posts.slug }).from(schema.posts).where(eq(schema.posts.status, 'published'));
    return rows.map((r) => ({ slug: r.slug }));
  } catch {
    return []; // base indisponible au build : les articles seront générés à la première visite
  }
}

const fmt = (d: Date | null) => (d ? new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).format(d) : '');

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const data = await getPost(slug);
  if (!data) return { title: 'Article introuvable', robots: { index: false } };
  const { post, cover } = data;
  const url = post.canonical || `${SITE_URL}/blog/${post.slug}`;
  const title = post.seoTitle || post.title;
  const description = post.seoDescription || post.excerpt;
  const image = cover ? mediaBest(cover, 1200) : `${SITE_URL}/og?title=${encodeURIComponent(post.title)}`;
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    robots: post.noindex ? { index: false, follow: true } : undefined,
    openGraph: { type: 'article', url, title, description, siteName: 'Koeda', locale: 'fr_FR', publishedTime: post.publishedAt?.toISOString(), modifiedTime: post.updatedAt.toISOString(), images: [{ url: image, width: 1200, height: 630, alt: cover?.alt || post.title }] },
    twitter: { card: 'summary_large_image', title, description, images: [image] },
  };
}

export default async function Article({ params }: { params: Promise<{ lang: string; slug: string }> }) {
  const { lang, slug } = await params;
  if (lang === 'en') permanentRedirect(`/blog/${slug}`);
  const data = await getPost(slug);
  if (!data) {
    await redirectIfKnown(`/blog/${slug}`);
    notFound();
  }
  const { post, category, author, cover, faq, tags } = data;
  const doc = post.content as DocNode;
  const toc = headings(doc);
  const ids: string[] = [];
  walk(doc, (n) => n.type === 'image' && typeof n.attrs?.mediaId === 'string' && ids.push(n.attrs.mediaId));
  const [media, related] = await Promise.all([mediaByIds(ids), relatedPosts(post.id, post.categoryId)]);
  const url = `${SITE_URL}/blog/${post.slug}`;
  const crumbs: [string, string][] = [['Accueil', '/'], ['Blog', '/blog'], ...(category ? [[category.name, `/blog/categorie/${category.slug}`] as [string, string]] : []), [post.title, `/blog/${post.slug}`]];

  const ld = [
    {
      '@context': 'https://schema.org', '@type': 'BlogPosting', headline: post.title, description: post.seoDescription || post.excerpt,
      datePublished: post.publishedAt?.toISOString(), dateModified: post.updatedAt.toISOString(), inLanguage: 'fr', mainEntityOfPage: url, url,
      wordCount: post.wordCount, image: cover ? mediaBest(cover, 1200) : `${SITE_URL}/og?title=${encodeURIComponent(post.title)}`,
      keywords: [post.focusKeyword, ...post.secondaryKeywords].filter(Boolean).join(', '),
      articleSection: category?.name,
      author: author ? { '@type': 'Person', name: author.name, url: `${SITE_URL}/blog/auteur/${author.slug}`, jobTitle: author.role ?? undefined, sameAs: author.sameAs } : { '@type': 'Organization', name: 'Koeda' },
      publisher: { '@id': `${SITE_URL}/#org` },
    },
    breadcrumbLd(crumbs),
    ...(faq.length ? [faqLd(faq.map((f) => ({ q: f.question, a: f.answer })))] : []),
  ];

  return (
    <article className="post">
      <div className="read-progress" aria-hidden="true" />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(ld)} />
      <header className="post-head">
        <div className="wrap post-narrow">
          <ol className="crumbs">
            {crumbs.slice(0, -1).map(([n, p]) => <li key={p}><Link href={p}>{n}</Link></li>)}
          </ol>
          <h1 className="h-display post-title">{post.title}</h1>
          {post.excerpt && <p className="lead">{post.excerpt}</p>}
          <div className="post-meta">
            {author && <Link href={`/blog/auteur/${author.slug}`} className="post-author"><span className="av-s">{author.name.slice(0, 1)}</span>{author.name}</Link>}
            <span>Publié le {fmt(post.publishedAt)}</span>
            {post.updatedAt.getTime() - (post.publishedAt?.getTime() ?? 0) > 864e5 && <span>Mis à jour le {fmt(post.updatedAt)}</span>}
            <span>{post.readingMinutes} min de lecture</span>
          </div>
        </div>
      </header>
      {cover && (
        <div className="wrap post-cover-w">
          <img className="post-cover" src={mediaBest(cover, 1200)} srcSet={cover.sizes.map((w) => `${mediaBest({ key: cover.key, sizes: [w] }, w)} ${w}w`).join(', ')} sizes="(min-width: 1100px) 1040px, 100vw" alt={cover.alt} width={cover.width} height={cover.height} fetchPriority="high" />
          {cover.credit && <p className="post-credit">{cover.credit}</p>}
        </div>
      )}
      <div className="wrap post-layout">
        {toc.length > 2 && (
          <aside className="post-toc">
            <details open>
              <summary>Sommaire</summary>
              <ol>{toc.map((h) => <li key={h.id} className={h.level === 3 ? 'sub' : ''}><a href={`#${h.id}`}>{h.text}</a></li>)}</ol>
            </details>
          </aside>
        )}
        <div className="post-main">
          <PostBody doc={doc} media={media} postId={post.id} />
          {faq.length > 0 && (
            <section className="post-faq">
              <h2>Questions fréquentes</h2>
              <Faq items={faq.map((f) => ({ q: f.question, a: f.answer }))} />
            </section>
          )}
          {tags.length > 0 && <p className="post-tags">{tags.map((t) => <Link key={t.slug} href={`/blog/etiquette/${t.slug}`} className="chip chip-neutral">#{t.name}</Link>)}</p>}
          <Share url={url} title={post.title} />
          {author && (
            <aside className="author-box">
              <span className="av-l">{author.name.slice(0, 1)}</span>
              <div>
                <p className="author-n"><Link href={`/blog/auteur/${author.slug}`}>{author.name}</Link>{author.role && <span> · {author.role}</span>}</p>
                {author.bio && <p>{author.bio}</p>}
              </div>
            </aside>
          )}
        </div>
      </div>
      {related.length > 0 && (
        <section className="sec sec-soft">
          <div className="wrap">
            <h2 className="h-sec" style={{ marginBottom: 28 }}>À lire aussi</h2>
            <div className="pgrid">{related.map((r) => <PostCard key={r.id} post={r} />)}</div>
          </div>
        </section>
      )}
    </article>
  );
}
