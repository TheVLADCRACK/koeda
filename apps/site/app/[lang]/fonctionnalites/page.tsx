import { CheckmarkCircle02Icon } from '@hugeicons/core-free-icons';
import { Demo, type DemoName } from '@/components/demos/demo';
import { FinalCta } from '@/components/sections/final-cta';
import { PageHead } from '@/components/sections/page-head';
import { Icon } from '@/components/ui/icon';
import { ICONS, type IconKey } from '@/components/ui/icons-map';
import { pageCtx } from '@/lib/page';
import { breadcrumbLd, jsonLd, pageMeta } from '@/lib/seo';
import { href } from '@/lib/site';

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }) {
  const { lang, t } = await pageCtx(params);
  return pageMeta(lang, '/fonctionnalites', t.features.title, t.features.sub);
}

export default async function Features({ params }: { params: Promise<{ lang: string }> }) {
  const { lang, t } = await pageCtx(params);
  const f = t.features;
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(breadcrumbLd([[t.notFound.home, href(lang, '/')], [t.nav.features, href(lang, '/fonctionnalites')]]))} />
      <PageHead title={f.title} sub={f.sub} crumbs={[[t.notFound.home, href(lang, '/')]]}>
        <nav className="fchips" aria-label={t.nav.features}>
          {f.sections.map((s) => <a key={s.id} href={`#${s.id}`} className="chip chip-neutral">{s.title}</a>)}
        </nav>
      </PageHead>
      {f.sections.map((s, i) => (
        <section key={s.id} id={s.id} className={`sec fsec ${i % 2 ? 'sec-soft' : ''}`}>
          <div className={`wrap ${s.demo ? 'grid-2' : 'fsec-solo'}`}>
            <div className={`rv ${i % 2 && s.demo ? 'order-2' : ''}`}>
              <span className="icon-tile"><Icon icon={ICONS[s.icon as IconKey]} /></span>
              <h2 className="h-sec">{s.title}</h2>
              <p className="lead">{s.body}</p>
              <ul className="ticks">{s.points.map((p) => <li key={p}><Icon icon={CheckmarkCircle02Icon} />{p}</li>)}</ul>
            </div>
            {s.demo && <div className="rv-scale"><Demo name={s.demo as DemoName} lang={lang} /></div>}
          </div>
        </section>
      ))}
      <section className="sec"><div className="wrap"><p className="center muted small-note">{f.docsNote}</p></div></section>
      <FinalCta lang={lang} />
    </>
  );
}
