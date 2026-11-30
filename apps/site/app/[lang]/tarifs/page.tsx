import { Faq } from '@/components/sections/faq';
import { FinalCta } from '@/components/sections/final-cta';
import { PageHead } from '@/components/sections/page-head';
import { PricingCards } from '@/components/sections/pricing-cards';
import { pageCtx } from '@/lib/page';
import { getPricing } from '@/lib/pricing';
import { breadcrumbLd, faqLd, jsonLd, pageMeta, softwareLd } from '@/lib/seo';
import { href } from '@/lib/site';

export const revalidate = 3600;

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }) {
  const { lang, t } = await pageCtx(params);
  return pageMeta(lang, '/tarifs', t.pricing.title, t.pricing.sub);
}

export default async function Pricing({ params }: { params: Promise<{ lang: string }> }) {
  const { lang, t } = await pageCtx(params);
  const p = t.pricing;
  const pricing = await getPricing();
  const faq = t.help.groups[3]!.items;
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd([softwareLd(lang, pricing), faqLd(faq), breadcrumbLd([[t.notFound.home, href(lang, '/')], [t.nav.pricing, href(lang, '/tarifs')]])])} />
      <PageHead title={p.title} sub={p.sub} crumbs={[[t.notFound.home, href(lang, '/')]]} />
      <section className="sec" style={{ paddingTop: 8 }}>
        <div className="wrap">
          <PricingCards t={p} lang={lang} plans={pricing?.plans ?? null} discount={pricing?.yearlyDiscount ?? 0.2} placement="pricing" />
          <p className="center muted small-note">{p.unavailable}</p>
        </div>
      </section>
      <section className="sec sec-soft">
        <div className="wrap">
          <h2 className="h-sec center rv" style={{ marginBottom: 28 }}>{p.compareTitle}</h2>
          {/* Ordinateur : tableau ; mobile : une carte par critère (aucun tableau qui déborde). */}
          <div className="cmp rv" role="table" aria-label={p.compareTitle}>
            <div className="cmp-row cmp-head" role="row">
              <span role="columnheader" />
              {(['essentiel', 'pro', 'business'] as const).map((id) => <span key={id} role="columnheader" className={id === 'pro' ? 'cmp-pro' : ''}>{p.plans[id].name}</span>)}
            </div>
            {p.rows.map((r) => (
              <div key={r.label} className="cmp-row" role="row">
                <span role="rowheader">{r.label}</span>
                {r.v.map((v, i) => <span key={i} role="cell" data-plan={[p.plans.essentiel.name, p.plans.pro.name, p.plans.business.name][i]} className={i === 1 ? 'cmp-pro' : ''}>{v}</span>)}
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="sec">
        <div className="wrap grid-3 two">
          <div className="card card-pad rv"><h2 className="h-card">{p.pay.title}</h2><p className="muted">{p.pay.body}</p></div>
          <div className="card card-pad rv"><h2 className="h-card">{p.referral.title}</h2><p className="muted">{p.referral.body}</p></div>
        </div>
      </section>
      <section className="sec sec-soft">
        <div className="wrap faq-wrap">
          <div className="sec-head"><h2 className="h-sec">{p.faqTitle}</h2></div>
          <Faq items={faq} />
        </div>
      </section>
      <FinalCta lang={lang} />
    </>
  );
}
