import { PageHead } from '@/components/sections/page-head';
import { pageCtx } from '@/lib/page';
import { href } from '@/lib/site';

// Espace affilié : prévu après le lancement (CDC 8.16.3). Emplacement réservé, non indexé, rien de construit.
export const metadata = { title: 'Espace affilié', robots: { index: false, follow: false } };

export default async function Affiliates({ params }: { params: Promise<{ lang: string }> }) {
  const { lang, t } = await pageCtx(params);
  return <PageHead title={lang === 'fr' ? 'Espace affilié' : 'Affiliate space'} sub={lang === 'fr' ? 'Le programme d’affiliation ouvrira après le lancement.' : 'The affiliate programme opens after launch.'} crumbs={[[t.notFound.home, href(lang, '/')]]} />;
}
