'use client';

import { Globe02Icon } from '@hugeicons/core-free-icons';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Icon } from './icon';

/** Bascule français ↔ anglais en gardant la page courante (le blog n'existe qu'en français : retour à l'accueil). */
export function LangSwitch({ lang, className = '' }: { lang: 'fr' | 'en'; className?: string }) {
  const path = usePathname() || '/';
  const base = lang === 'en' ? path.replace(/^\/en(?=\/|$)/, '') || '/' : path;
  const page = base.startsWith('/blog') ? '/' : base;
  const to = lang === 'fr' ? (page === '/' ? '/en' : `/en${page}`) : page;
  const other = lang === 'fr' ? 'en' : 'fr';
  return (
    <Link href={to} hrefLang={other} lang={other} className={`lang-sw ${className}`} aria-label={other === 'en' ? 'English' : 'Français'}>
      <Icon icon={Globe02Icon} className="ico" />
      <span aria-hidden="true">{lang.toUpperCase()}</span>
    </Link>
  );
}
