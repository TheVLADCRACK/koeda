import { notFound } from 'next/navigation';
import { PageHead } from '@/components/sections/page-head';
import { LEGAL, LEGAL_EN } from '@/content/legal';
import { pageCtx } from '@/lib/page';
import { pageMeta } from '@/lib/seo';
import { href } from '@/lib/site';

export const dynamicParams = false;
export const generateStaticParams = () => Object.keys(LEGAL).map((page) => ({ page }));

export async function generateMetadata({ params }: { params: Promise<{ lang: string; page: string }> }) {
  const { page } = await params;
  const { lang } = await pageCtx(params);
  const l = (lang === 'en' ? LEGAL_EN : LEGAL)[page]!;
  return pageMeta(lang, `/legal/${page}`, l.title, l.description);
}

export default async function Legal({ params }: { params: Promise<{ lang: string; page: string }> }) {
  const { page } = await params;
  const { lang, t } = await pageCtx(params);
  const l = (lang === 'en' ? LEGAL_EN : LEGAL)[page];
  if (!l) notFound();
  return (
    <>
      <PageHead title={l.title} crumbs={[[t.notFound.home, href(lang, '/')]]} sub={lang === 'en' ? `Last updated: ${l.updated}` : `Mise à jour : ${l.updated}`} />
      <section className="sec" style={{ paddingTop: 8 }}>
        <div className="wrap post-narrow prose-k">
          {l.sections.map((s) => (
            <section key={s.h}><h2>{s.h}</h2>{s.p.map((p) => <p key={p.slice(0, 40)}>{p}</p>)}</section>
          ))}
        </div>
      </section>
    </>
  );
}
