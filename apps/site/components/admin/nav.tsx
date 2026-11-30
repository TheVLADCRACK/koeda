'use client';

import {
  Analytics01Icon, ArrowDataTransferHorizontalIcon, DashboardSquare01Icon, Folder01Icon, Image01Icon, Mail01Icon, News01Icon,
  PlugSocketIcon, SmartPhone01Icon, Target02Icon, UserCircleIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export const ADMIN_NAV = [
  { href: '/blog/admin', label: 'Tableau de bord', icon: DashboardSquare01Icon, main: true },
  { href: '/blog/admin/articles', label: 'Articles', icon: News01Icon, main: true },
  { href: '/blog/admin/statistiques', label: 'Statistiques', icon: Analytics01Icon, main: true },
  { href: '/blog/admin/demandes', label: 'Demandes', icon: Mail01Icon, main: true },
  { href: '/blog/admin/categories', label: 'Catégories', icon: Folder01Icon },
  { href: '/blog/admin/medias', label: 'Médiathèque', icon: Image01Icon },
  { href: '/blog/admin/apk', label: 'APK livreur', icon: SmartPhone01Icon },
  { href: '/blog/admin/redirections', label: 'Redirections et liens', icon: ArrowDataTransferHorizontalIcon },
  { href: '/blog/admin/pixels', label: 'Pixels et conversions', icon: Target02Icon },
  { href: '/blog/admin/integrations', label: 'Intégrations', icon: PlugSocketIcon },
  { href: '/blog/admin/compte', label: 'Compte et sessions', icon: UserCircleIcon },
] as const;

const active = (path: string, href: string) => (href === '/blog/admin' ? path === href : path.startsWith(href));

export function SideNav({ badges }: { badges: Record<string, number> }) {
  const path = usePathname();
  return (
    <nav className="adm-nav" aria-label="Administration">
      {ADMIN_NAV.map((n) => (
        <Link key={n.href} href={n.href} className={`adm-link ${active(path, n.href) ? 'on' : ''}`} aria-current={active(path, n.href) ? 'page' : undefined}>
          <HugeiconsIcon icon={n.icon} className="ico" strokeWidth={1.5} />
          <span>{n.label}</span>
          {badges[n.href] ? <span className="adm-badge">{badges[n.href]}</span> : null}
        </Link>
      ))}
    </nav>
  );
}

/** Barre du bas sur mobile : les 4 écrans du quotidien + « Plus » (tiroir natif). */
export function BottomNav({ badges }: { badges: Record<string, number> }) {
  const path = usePathname();
  return (
    <nav className="adm-bottom" aria-label="Administration">
      {ADMIN_NAV.filter((n) => 'main' in n).map((n) => (
        <Link key={n.href} href={n.href} className={active(path, n.href) ? 'on' : ''}>
          <HugeiconsIcon icon={n.icon} size={22} strokeWidth={1.5} />
          <span>{n.label.split(' ')[0]}</span>
          {badges[n.href] ? <i className="adm-dot" /> : null}
        </Link>
      ))}
      <details className="adm-more">
        <summary><span className="adm-more-i" aria-hidden="true">•••</span><span>Plus</span></summary>
        <div className="adm-more-p">
          {ADMIN_NAV.filter((n) => !('main' in n)).map((n) => (
            <Link key={n.href} href={n.href} onClick={(e) => (e.currentTarget.closest('details') as HTMLDetailsElement).removeAttribute('open')}>
              <HugeiconsIcon icon={n.icon} size={20} strokeWidth={1.5} />{n.label}
            </Link>
          ))}
        </div>
      </details>
    </nav>
  );
}
