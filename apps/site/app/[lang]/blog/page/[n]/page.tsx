import { notFound, permanentRedirect } from 'next/navigation';
import { BlogIndex } from '@/components/blog/blog-index';
import { dict } from '@/content';
import { pageMeta } from '@/lib/seo';

export const revalidate = 3600;

export async function generateMetadata({ params }: { params: Promise<{ n: string }> }) {
  const { n } = await params;
  const t = dict('fr').blog;
  return pageMeta('fr', `/blog/page/${n}`, `${t.title}, page ${n}`, t.sub, { translated: false });
}

export default async function BlogPage({ params }: { params: Promise<{ lang: string; n: string }> }) {
  const { lang, n } = await params;
  if (lang === 'en') permanentRedirect(`/blog/page/${n}`);
  const page = Number(n);
  if (!Number.isInteger(page) || page < 2 || page > 500) notFound();
  return <BlogIndex page={page} />;
}
