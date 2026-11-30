import { Menu01Icon } from '@hugeicons/core-free-icons';
import Link from 'next/link';
import type { Dict } from '@/content';
import { href, loginUrl, type Lang } from '@/lib/site';
import { Icon } from '../ui/icon';
import { LangSwitch } from '../ui/lang-switch';
import { Logo } from '../ui/logo';
import { SignupLink } from '../ui/signup-link';

export function navItems(t: Dict, lang: Lang) {
  return [
    { label: t.nav.features, href: href(lang, '/fonctionnalites') },
    { label: t.nav.pricing, href: href(lang, '/tarifs') },
    { label: t.nav.how, href: href(lang, '/comment-ca-marche') },
    { label: t.nav.blog, href: '/blog' }, // articles en français ; une version anglaise n'existe que si elle est traduite
    { label: t.nav.help, href: href(lang, '/aide') },
  ];
}

/** En-tête : transparent en haut de page, masqué en descendant, épinglé et translucide en remontant (boot.tsx). Le menu mobile est un <details> natif : utilisable sans JavaScript, au clavier, au pouce. */
export function Header({ t, lang }: { t: Dict; lang: Lang }) {
  const items = navItems(t, lang);
  return (
    <header className="hdr" data-hdr>
      <div className="wrap hdr-in">
        <Link href={href(lang, '/')} className="hdr-logo" aria-label="Koeda, accueil">
          <Logo />
        </Link>
        <nav className="hdr-nav" aria-label="Navigation principale">
          {items.map((i) => (
            <Link key={i.href} href={i.href} className="hdr-link">
              {i.label}
            </Link>
          ))}
        </nav>
        <div className="hdr-actions">
          <LangSwitch lang={lang} />
          <a href={loginUrl()} className="hdr-link hdr-login">
            {t.nav.login}
          </a>
          <SignupLink lang={lang} placement="header" className="btn btn-primary btn-sm hdr-cta">
            {t.nav.signup}
          </SignupLink>
          <details className="mnav" data-mnav>
            <summary className="mnav-btn" aria-label={t.nav.menu}>
              <Icon icon={Menu01Icon} className="ico mnav-open" />
              <span className="mnav-x" aria-hidden="true" />
            </summary>
            <div className="mnav-panel">
              <nav aria-label={t.nav.menu}>
                {items.map((i) => (
                  <Link key={i.href} href={i.href} className="mnav-link">
                    {i.label}
                  </Link>
                ))}
                <Link href={href(lang, '/livreur')} className="mnav-link">
                  {t.nav.driverApp}
                </Link>
              </nav>
              <div className="mnav-foot">
                <a href={loginUrl()} className="btn btn-secondary btn-block">
                  {t.nav.login}
                </a>
                <SignupLink lang={lang} placement="menu" className="btn btn-primary btn-block">
                  {t.nav.signup}
                </SignupLink>
              </div>
            </div>
          </details>
        </div>
      </div>
    </header>
  );
}
