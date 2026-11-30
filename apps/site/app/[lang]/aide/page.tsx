import Link from 'next/link';
import { Faq } from '@/components/sections/faq';
import { PageHead } from '@/components/sections/page-head';
import { pageCtx } from '@/lib/page';
import { faqLd, jsonLd, pageMeta } from '@/lib/seo';
import { href, waLink } from '@/lib/site';

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }) {
  const { lang, t } = await pageCtx(params);
  return pageMeta(lang, '/aide', t.help.title, t.help.sub);
}

export default async function Help({ params }: { params: Promise<{ lang: string }> }) {
  const { lang, t } = await pageCtx(params);
  const wa = waLink();
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(faqLd(t.help.groups.flatMap((g) => g.items)))} />
      <PageHead title={t.help.title} sub={t.help.sub} crumbs={[[t.notFound.home, href(lang, '/')]]}>
        <nav className="fchips" aria-label={t.help.title}>{t.help.groups.map((g, i) => <a key={g.title} href={`#g${i}`} className="chip chip-neutral">{g.title}</a>)}</nav>
      </PageHead>
      <section className="sec" style={{ paddingTop: 16 }}>
        <div className="wrap help-groups">
          {t.help.groups.map((g, i) => (
            <div key={g.title} id={`g${i}`} className="help-g">
              <h2 className="h-card">{g.title}</h2>
              <Faq items={g.items} />
            </div>
          ))}
          <div className="card card-pad help-contact">
            <h2 className="h-card">{t.contact.title}</h2>
            <p className="muted">{t.contact.sub}</p>
            <div className="hero-cta" style={{ marginTop: 12 }}>
              <Link className="btn btn-primary" href={href(lang, '/contact')}>{t.cta.demo}</Link>
              {wa && <a className="btn btn-wa" href={wa} target="_blank" rel="noopener" data-track="whatsapp_click" data-placement="help">{t.cta.whatsapp}</a>}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
