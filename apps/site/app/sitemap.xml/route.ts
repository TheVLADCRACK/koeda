import { xml } from '@/lib/sitemap';
import { SITE_URL } from '@/lib/site';

export const revalidate = 3600;

// Index de sitemaps : pages, articles, catégories et auteurs.
export async function GET() {
  const now = new Date().toISOString();
  const maps = ['pages', 'posts', 'taxonomies'].map((n) => `<sitemap><loc>${SITE_URL}/sitemaps/${n}.xml</loc><lastmod>${now}</lastmod></sitemap>`).join('');
  return xml(`<?xml version="1.0" encoding="UTF-8"?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${maps}</sitemapindex>`);
}
