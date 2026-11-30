import { Demo } from '@/components/demos/demo';
import { FinalCta } from '@/components/sections/final-cta';
import { PageHead } from '@/components/sections/page-head';
import { RouteMap } from '@/components/sections/route-map';
import { Steps } from '@/components/sections/steps';
import { pageCtx } from '@/lib/page';
import { jsonLd, pageMeta } from '@/lib/seo';
import { href, SITE_URL } from '@/lib/site';

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }) {
  const { lang, t } = await pageCtx(params);
  return pageMeta(lang, '/comment-ca-marche', t.how.title, t.how.sub);
}

export default async function How({ params }: { params: Promise<{ lang: string }> }) {
  const { lang, t } = await pageCtx(params);
  const howTo = { '@context': 'https://schema.org', '@type': 'HowTo', name: t.how.title, description: t.how.sub, url: `${SITE_URL}${href(lang, '/comment-ca-marche')}`, step: t.how.steps.map((s, i) => ({ '@type': 'HowToStep', position: i + 1, name: s.title, text: s.body })) };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(howTo)} />
      <PageHead title={t.how.title} sub={t.how.sub} crumbs={[[t.notFound.home, href(lang, '/')]]} />
      <section className="sec" style={{ paddingTop: 24 }}>
        <div className="wrap grid-2 how-grid">
          <div className="how-sticky"><div className="rv-scale"><RouteMap /></div></div>
          <Steps items={t.how.steps} />
        </div>
      </section>
      <section className="sec sec-soft"><div className="wrap"><div className="sec-head center rv"><h2 className="h-sec">{t.home.tour.tabs[1]!.title}</h2><p className="lead">{t.home.tour.tabs[1]!.body}</p></div><div className="rv" style={{ marginTop: 32 }}><Demo name="paste" lang={lang} /></div></div></section>
      <FinalCta lang={lang} />
    </>
  );
}
