import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import { Pager, PostGrid } from '@/components/blog/post-card';
import { categoriesWithCounts, listPosts } from '@/lib/blog';
import { redirectIfKnown } from '@/lib/redirects';
import { breadcrumbLd, jsonLd, pageMeta } from '@/lib/seo';

export const revalidate = 3600;

async function find(slug: string) {
  return (await categoriesWithCounts()).find((c) => c.slug === slug);
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const c = await find(slug);
  if (!c) return { robots: { index: false } };
  return pageMeta('fr', `/blog/categorie/${slug}`, c.seoTitle || `${c.name} : articles et conseils`, c.seoDescription || c.description || `Les articles Koeda sur ${c.name}.`, { translated: false, noindex: c.n === 0 });
}

export default async function Category({ params, searchParams }: { params: Promise<{ lang: string; slug: string }>; searchParams: Promise<{ page?: string }> }) {
  const { lang, slug } = await params;
  if (lang === 'en') permanentRedirect(`/blog/categorie/${slug}`);
  const c = await find(slug);
  if (!c) {
    await redirectIfKnown(`/blog/categorie/${slug}`);
    notFound();
  }
  const page = Math.max(1, Number((await searchParams).page) || 1);
  const { rows, pages } = await listPosts({ category: slug, page });
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(breadcrumbLd([['Accueil', '/'], ['Blog', '/blog'], [c.name, `/blog/categorie/${slug}`]]))} />
      <section className="page-head">
        <div className="wrap">
          <ol className="crumbs"><li><Link href="/blog">Blog</Link></li></ol>
          <h1 className="h-display">{c.name}</h1>
          {c.intro || c.description ? <p className="lead">{c.intro || c.description}</p> : null}
        </div>
      </section>
      <section className="sec" style={{ paddingTop: 32 }}>
        <div className="wrap">
          {rows.length ? <PostGrid posts={rows} /> : <p className="empty">Aucun article dans cette catégorie pour le moment.</p>}
          <Pager page={page} pages={pages} base={`/blog/categorie/${slug}`} query />
        </div>
      </section>
    </>
  );
}
