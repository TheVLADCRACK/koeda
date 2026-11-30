import { permanentRedirect } from 'next/navigation';
import { BlogIndex } from '@/components/blog/blog-index';
import { dict } from '@/content';
import { pageMeta } from '@/lib/seo';

export async function generateMetadata({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const t = dict('fr').blog;
  const { q } = await searchParams;
  return pageMeta('fr', '/blog', t.title, t.sub, { translated: false, noindex: Boolean(q) });
}

export default async function Blog({ params, searchParams }: { params: Promise<{ lang: string }>; searchParams: Promise<{ q?: string }> }) {
  const { lang } = await params;
  if (lang === 'en') permanentRedirect('/blog'); // articles en français seulement tant qu'aucun n'est traduit
  const { q } = await searchParams;
  return <BlogIndex page={1} q={q?.trim().slice(0, 80) || undefined} />;
}
