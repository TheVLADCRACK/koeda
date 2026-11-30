import { FinalCta } from '@/components/sections/final-cta';
import { PageHead } from '@/components/sections/page-head';
import { pageCtx } from '@/lib/page';
import { pageMeta } from '@/lib/seo';
import { href } from '@/lib/site';

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }) {
  const { lang, t } = await pageCtx(params);
  return pageMeta(lang, '/a-propos', t.about.title, t.about.sub);
}

export default async function About({ params }: { params: Promise<{ lang: string }> }) {
  const { lang, t } = await pageCtx(params);
  return (
    <>
      <PageHead title={t.about.title} sub={t.about.sub} crumbs={[[t.notFound.home, href(lang, '/')]]} />
      <section className="sec" style={{ paddingTop: 16 }}>
        <div className="wrap about">
          {t.about.blocks.map((b) => (
            <div key={b.title} className="rv"><h2 className="h-card">{b.title}</h2><p className="lead">{b.body}</p></div>
          ))}
        </div>
      </section>
      <FinalCta lang={lang} />
    </>
  );
}
