import { Coins01Icon, KanbanIcon, Package02Icon, PackageAddIcon, SmartPhone01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { lockup } from '@koeda/ui/illustrations';
import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import type { ReactNode } from 'react';
import type { partnerSpace } from '@/lib/partner';
import { LangSwitch } from '../auth/lang-switch';
import { SignOutButton } from '../auth/sign-out';
import { NavLink } from '../shell/nav-link';
import { Svg } from '../svg';
import { AgencySwitch, PartnerLive } from './live';

type Space = NonNullable<Awaited<ReturnType<typeof partnerSpace>>>;
const initials = (s: string) =>
  s
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');

/** Coque de l'espace partenaire (P-03) : trois sections, agence choisie en haut, onglets en bas sur mobile. */
export async function PartnerShell({ space, userName, children }: { space: Space; userName: string; children: ReactNode }) {
  const t = await getTranslations('partner');
  const { current: c, all } = space;
  const links = [
    { href: '/p', icon: KanbanIcon, label: t('menu.orders'), exact: true },
    { href: '/p/money', icon: Coins01Icon, label: t('menu.money') },
    { href: '/p/stock', icon: Package02Icon, label: t('menu.stock') },
  ];
  const agencies = all.map((a) => ({ id: a.agencyId, name: a.agency.name, city: a.agency.city, open: a.open, prefix: a.agency.orderPrefix }));
  return (
    <div className="app papp">
      <aside className="side">
        <div className="kside">
          <Svg art={lockup} role="img" aria-label="Koeda" />
          <span>{t('title')}</span>
        </div>
        <Link className="btn btn-primary btn-sm" href="/p/orders/new" style={{ margin: '10px 0 12px', justifyContent: 'center' }}>
          <HugeiconsIcon icon={PackageAddIcon} className="ico" />
          {t('newOrder')}
        </Link>
        <nav aria-label={t('title')} style={{ display: 'grid', gap: 1 }}>
          <div className="nav-h">{c.partner.name}</div>
          {links.map((l) => (
            <NavLink key={l.href} {...l} />
          ))}
        </nav>
        <div className="side-foot">
          <Link className="trial" href="/p/agencies">
            <b style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <HugeiconsIcon icon={SmartPhone01Icon} className="ico" style={{ width: 16, height: 16 }} />
              {t('install.title')}
            </b>
            <span className="muted" style={{ fontSize: 12 }}>{t('install.short')}</span>
          </Link>
          <div className="me">
            <span className="avatar">{initials(userName)}</span>
            <div style={{ minWidth: 0 }}>
              <b style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{userName}</b>
              <div className="muted" style={{ fontSize: 12 }}>{c.partner.name}</div>
            </div>
          </div>
          <SignOutButton />
        </div>
      </aside>
      <div className="main">
        <div className="mtop">
          <Svg art={lockup} role="img" aria-label="Koeda" style={{ height: 20, width: 'auto', color: 'var(--text)' }} />
          <span style={{ flex: 1 }} />
          <AgencySwitch agencies={agencies} current={c.agencyId} compact />
          <SignOutButton compact />
        </div>
        <div className="topb">
          <AgencySwitch agencies={agencies} current={c.agencyId} />
          <span className="sp" />
          <PartnerLive />
          <LangSwitch />
        </div>
        <main className="page">{children}</main>
        <nav className="pnav" aria-label={t('title')}>
          {links.map((l) => (
            <NavLink key={l.href} className="" {...l} />
          ))}
        </nav>
      </div>
    </div>
  );
}
