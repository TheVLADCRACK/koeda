import { ArrowRight01Icon } from '@hugeicons/core-free-icons';
import Link from 'next/link';
import type { Dict } from '@/content';
import { href, loginUrl, SOCIALS, type Lang } from '@/lib/site';
import { Icon } from '../ui/icon';
import { LangSwitch } from '../ui/lang-switch';
import { Logo } from '../ui/logo';
import { SignupLink } from '../ui/signup-link';

export function Footer({ t, lang }: { t: Dict; lang: Lang }) {
  const h = (p: string) => href(lang, p);
  const cols: { title: string; links: [string, string][] }[] = [
    {
      title: t.footer.product,
      links: [
        [t.nav.features, h('/fonctionnalites')],
        [t.nav.pricing, h('/tarifs')],
        [t.nav.how, h('/comment-ca-marche')],
        [t.footer.simulator, h('/simulateur')],
        [t.nav.driverApp, h('/livreur')],
      ],
    },
    {
      title: t.footer.resources,
      links: [
        [t.nav.blog, '/blog'],
        [t.nav.help, h('/aide')],
        [t.footer.contact, h('/contact')],
        [t.footer.status, h('/maintenance')],
      ],
    },
    {
      title: t.footer.company,
      links: [
        [t.footer.aboutUs, h('/a-propos')],
        [t.nav.login, loginUrl()],
      ],
    },
    {
      title: t.footer.legal,
      links: [
        [t.footer.mentions, h('/legal/mentions-legales')],
        [t.footer.privacy, h('/legal/confidentialite')],
        [t.footer.cookies, h('/legal/cookies')],
        [t.footer.terms, h('/legal/cgu')],
      ],
    },
  ];
  return (
    <footer className="ftr">
      <div className="wrap">
        <div className="ftr-top">
          <div className="ftr-brand">
            <Link href={h('/')} aria-label="Koeda, accueil" className="ftr-logo">
              <Logo />
            </Link>
            <p>{t.footer.about}</p>
            <SignupLink lang={lang} placement="footer" className="btn btn-light">
              {t.cta.signup}
              <Icon icon={ArrowRight01Icon} className="ico ico-go" />
            </SignupLink>
          </div>
          {cols.map((c) => (
            <nav key={c.title} aria-label={c.title} className="ftr-col">
              <h2>{c.title}</h2>
              <ul>
                {c.links.map(([label, to]) => (
                  <li key={to}>
                    {to.startsWith('http') ? <a href={to}>{label}</a> : <Link href={to}>{label}</Link>}
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className="ftr-bottom">
          <p>
            © {new Date().getFullYear()} Koeda. {t.footer.rights}
          </p>
          <div className="ftr-meta">
            {SOCIALS.map((s) => (
              <a key={s.name} href={s.url} rel="me noopener" target="_blank">
                {s.name}
              </a>
            ))}
            <button type="button" className="ftr-btn" data-consent-open>
              {t.footer.cookieSettings}
            </button>
            <LangSwitch lang={lang} className="lang-ink" />
          </div>
        </div>
      </div>
    </footer>
  );
}
