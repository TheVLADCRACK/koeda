import { ArrowRight01Icon, CheckmarkCircle02Icon } from '@hugeicons/core-free-icons';
import Link from 'next/link';
import { Demo } from '@/components/demos/demo';
import { Faq } from '@/components/sections/faq';
import { FinalCta } from '@/components/sections/final-cta';
import { PricingCards } from '@/components/sections/pricing-cards';
import { MoneyLoop } from '@/components/sections/money-loop';
import { ProblemArt, type ArtKey } from '@/components/sections/problem-art';
import { Simulator } from '@/components/sections/simulator';
import { Tour } from '@/components/sections/tour';
import { Icon } from '@/components/ui/icon';
import { SignupLink } from '@/components/ui/signup-link';
import { dict, isLang } from '@/content';
import { getPricing } from '@/lib/pricing';
import { faqLd, jsonLd, pageMeta, softwareLd } from '@/lib/seo';
import { href, type Lang } from '@/lib/site';

export const revalidate = 3600;

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  const t = dict(isLang(lang) ? lang : 'fr');
  return pageMeta(lang as Lang, '/', t.meta.defaultTitle, t.meta.defaultDescription);
}

export default async function Home({ params }: { params: Promise<{ lang: string }> }) {
  const { lang: l } = await params;
  const lang = l as Lang;
  const t = dict(lang);
  const h = t.home;
  const pricing = await getPricing();
  const faq = t.help.groups.flatMap((g) => g.items).filter((_, i) => [0, 4, 5, 8, 11].includes(i));

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd([faqLd(faq), softwareLd(lang, pricing)])} />

      {/* Héros centré : garantie, promesse, actions, puis la démo du tableau de bord sur toute la largeur. */}
      <section className="hero hero-c">
        <div className="wrap">
          <div className="hero-copy">
            <span className="badge">{h.hero.eyebrow}</span>
            <h1 className="h-display">{h.hero.title}</h1>
            <p className="lead">{h.hero.sub}</p>
            <div className="hero-cta">
              <SignupLink lang={lang} placement="hero" className="btn btn-primary">
                {t.cta.signup}
                <Icon icon={ArrowRight01Icon} className="ico ico-go" />
              </SignupLink>
              <a href="#demo" className="btn btn-secondary">{h.hero.secondary}</a>
            </div>
            <p className="hero-note">{h.hero.note}</p>
          </div>
          <div className="hero-visual rv-scale" style={{ '--d': '120ms' } as React.CSSProperties}>
            <Demo name="hero" lang={lang} eager />
          </div>
        </div>
      </section>

      {/* Problèmes : ce que l'agence perd aujourd'hui */}
      <section className="sec sec-soft">
        <div className="wrap">
          <div className="sec-head center rv">
            <span className="eyebrow">{h.problems.eyebrow}</span>
            <h2 className="h-sec">{h.problems.title}</h2>
            <p className="lead">{h.problems.sub}</p>
          </div>
          <div className="pb-grid">
            {h.problems.items.map((p, i) => (
              <article key={p.title} className="card card-pad pb rv" style={{ '--d': `${i * 70}ms` } as React.CSSProperties}>
                <ProblemArt name={p.art as ArtKey} />
                <h3 className="h-card">{p.title}</h3>
                <p>{p.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Circuit de l'argent */}
      <section className="sec sec-ink">
        <div className="wrap">
          <div className="sec-head center rv">
            <span className="eyebrow">{h.flow.eyebrow}</span>
            <h2 className="h-sec">{h.flow.title}</h2>
            <p className="lead">{h.flow.sub}</p>
          </div>
          <MoneyLoop nodes={h.flow.nodes} />
        </div>
      </section>

      {/* Visite guidée avec les vraies interfaces */}
      <section className="sec" id="demo">
        <div className="wrap">
          <div className="sec-head center rv">
            <span className="eyebrow">{h.tour.eyebrow}</span>
            <h2 className="h-sec">{h.tour.title}</h2>
            <p className="lead">{h.tour.sub}</p>
          </div>
          <div className="rv"><Tour tabs={h.tour.tabs} lang={lang} /></div>
        </div>
      </section>

      {/* App livreur : vraie capture de l'application */}
      <section className="sec sec-ink">
        <div className="wrap grid-2">
          <div className="rv">
            <span className="eyebrow">{h.driver.eyebrow}</span>
            <h2 className="h-sec">{h.driver.title}</h2>
            <p className="lead">{h.driver.body}</p>
            <ul className="ticks">
              {h.driver.points.map((p) => <li key={p}><Icon icon={CheckmarkCircle02Icon} />{p}</li>)}
            </ul>
            <Link href={href(lang, '/livreur')} className="btn btn-light">{h.driver.cta}<Icon icon={ArrowRight01Icon} className="ico ico-go" /></Link>
          </div>
          <div className="rv-scale shot">
            <img src="/img/app-livreur.webp" width={640} height={1351} alt={lang === 'fr' ? "Écran d'accueil de l'application livreur Koeda : argent à remettre, commandes livrées et prochaine livraison" : 'Home screen of the Koeda rider app: cash to hand in, deliveries and next job'} loading="lazy" decoding="async" />
          </div>
        </div>
      </section>

      {/* Espace partenaire */}
      <section className="sec">
        <div className="wrap grid-2">
          <div className="rv order-2">
            <span className="eyebrow">{h.partner.eyebrow}</span>
            <h2 className="h-sec">{h.partner.title}</h2>
            <p className="lead">{h.partner.body}</p>
            <Link href={`${href(lang, '/fonctionnalites')}#partenaires`} className="btn btn-secondary">{t.nav.features}<Icon icon={ArrowRight01Icon} className="ico ico-go" /></Link>
          </div>
          <div className="rv-scale"><Demo name="cash" lang={lang} /></div>
        </div>
      </section>

      {/* Tarifs résumés */}
      <section className="sec sec-soft" id="tarifs">
        <div className="wrap">
          <div className="sec-head center rv">
            <span className="eyebrow">{h.pricing.eyebrow}</span>
            <h2 className="h-sec">{h.pricing.title}</h2>
            <p className="lead">{h.pricing.sub}</p>
          </div>
          <PricingCards t={t.pricing} lang={lang} plans={pricing?.plans ?? null} discount={pricing?.yearlyDiscount ?? 0.2} placement="home-pricing" />
          <p className="center muted small-note">{t.pricing.unavailable} <Link className="link" href={href(lang, '/tarifs')}>{t.cta.seePricing}</Link></p>
        </div>
      </section>

      {/* Simulateur compact */}
      <section className="sec">
        <div className="wrap">
          <div className="sec-head center rv">
            <span className="eyebrow">{h.simulator.eyebrow}</span>
            <h2 className="h-sec">{h.simulator.title}</h2>
            <p className="lead">{h.simulator.sub}</p>
          </div>
          <div className="rv"><Simulator t={t.simulator} lang={lang} compact placement="home-simulator" /></div>
        </div>
      </section>

      {/* FAQ courte */}
      <section className="sec sec-soft">
        <div className="wrap faq-wrap">
          <div className="sec-head rv">
            <span className="eyebrow">{h.faq.eyebrow}</span>
            <h2 className="h-sec">{h.faq.title}</h2>
            <p className="lead"><Link className="link" href={href(lang, '/aide')}>{t.nav.help}</Link></p>
          </div>
          <Faq items={faq} />
        </div>
      </section>

      <FinalCta lang={lang} />
    </>
  );
}
