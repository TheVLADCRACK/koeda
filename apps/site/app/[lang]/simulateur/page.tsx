import { FinalCta } from '@/components/sections/final-cta';
import { PageHead } from '@/components/sections/page-head';
import { Simulator } from '@/components/sections/simulator';
import { pageCtx } from '@/lib/page';
import { pageMeta } from '@/lib/seo';
import { href } from '@/lib/site';

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }) {
  const { lang, t } = await pageCtx(params);
  return pageMeta(lang, '/simulateur', t.simulator.title, t.simulator.sub);
}

export default async function SimulatorPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang, t } = await pageCtx(params);
  return (
    <>
      <PageHead title={t.simulator.title} sub={t.simulator.sub} crumbs={[[t.notFound.home, href(lang, '/')]]} />
      <section className="sec" style={{ paddingTop: 8 }}><div className="wrap"><Simulator t={t.simulator} lang={lang} placement="simulator" /></div></section>
      <FinalCta lang={lang} />
    </>
  );
}
