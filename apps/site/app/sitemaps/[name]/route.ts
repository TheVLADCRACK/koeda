import { pageUrls, postUrls, taxonomyUrls, urlset, xml } from '@/lib/sitemap';

export const revalidate = 3600;
export const dynamicParams = false;
export const generateStaticParams = () => ['pages.xml', 'posts.xml', 'taxonomies.xml'].map((name) => ({ name }));

export async function GET(_: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  try {
    const urls = name === 'pages.xml' ? await pageUrls() : name === 'posts.xml' ? await postUrls() : await taxonomyUrls();
    return xml(urlset(urls));
  } catch (e) {
    console.error('[sitemap] génération impossible', (e as Error).message);
    return xml(urlset([]));
  }
}
