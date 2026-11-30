import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import { PostGrid } from '@/components/blog/post-card';
import { listPosts, tagsWithCounts } from '@/lib/blog';
import { pageMeta } from '@/lib/seo';

export const revalidate = 3600;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const tag = (await tagsWithCounts()).find((t) => t.slug === slug);
  if (!tag) return { robots: { index: false } };
  // Étiquettes non indexées tant qu'elles ont moins de 3 articles (pages trop pauvres).
  return pageMeta('fr', `/blog/etiquette/${slug}`, `#${tag.name}`, `Articles Koeda sur ${tag.name}.`, { translated: false, noindex: tag.n < 3 });
}

export default async function Tag({ params }: { params: Promise<{ lang: string; slug: string }> }) {
  const { lang, slug } = await params;
  if (lang === 'en') permanentRedirect(`/blog/etiquette/${slug}`);
  const tag = (await tagsWithCounts()).find((t) => t.slug === slug);
  if (!tag) notFound();
  const { rows } = await listPosts({ tag: slug, page: 1 });
  return (
    <>
      <section className="page-head"><div className="wrap"><ol className="crumbs"><li><Link href="/blog">Blog</Link></li></ol><h1 className="h-display">#{tag.name}</h1></div></section>
      <section className="sec" style={{ paddingTop: 32 }}><div className="wrap">{rows.length ? <PostGrid posts={rows} /> : <p className="empty">Aucun article pour le moment.</p>}</div></section>
    </>
  );
}
