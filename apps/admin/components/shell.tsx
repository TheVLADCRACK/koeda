import { BackLink } from './back';
import { Alert02Icon, Analytics01Icon, Briefcase01Icon, BubbleChatIcon, CheckListIcon, Clock01Icon, CreditCardIcon, DashboardSquare01Icon, Link01Icon, MoneySend01Icon, PercentIcon, Settings02Icon, UserGroupIcon, Wrench01Icon } from '@hugeicons/core-free-icons';
import { lockup } from '@koeda/ui/illustrations';
import type { ReactNode } from 'react';
import type { Admin } from '@/lib/auth';
import type { ConsoleAlert } from '@/lib/data';
import appPkg from '../../app/package.json';
import driverPkg from '../../driver/package.json';
import { NavLink } from './nav-link';
import { Search, SearchButton, SearchIcon, SignOut } from './search';
import { Svg } from './svg';
import { AlertBell, MobileMenu, PeriodChip } from './topbar';

const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('');

/** Coque de la console (C-03, CDC § 8.17.1) : Pilotage, Revenus, Plateforme ; icônes identiques à la maquette. */
export function ConsoleShell({ admin, maintenance, counts, alerts, children }: { admin: Admin; maintenance: string | null; counts: { support: number; errors: number }; alerts: ConsoleAlert[]; children: ReactNode }) {
  const groups = [
    {
      title: 'PILOTAGE',
      items: [
        { href: '/', icon: DashboardSquare01Icon, label: "Vue d'ensemble", exact: true },
        { href: '/agencies', icon: Briefcase01Icon, label: 'Agences' },
        { href: '/accounts', icon: UserGroupIcon, label: 'Comptes' },
        { href: '/onboarding-feedback', icon: CheckListIcon, label: "Retours d'onboarding" },
      ],
    },
    {
      title: 'REVENUS',
      items: [
        { href: '/analytics', icon: Analytics01Icon, label: 'Analytique' },
        { href: '/billing', icon: CreditCardIcon, label: 'Abonnements' },
        { href: '/referrals', icon: Link01Icon, label: 'Parrainage' },
        { href: '/affiliation', icon: PercentIcon, label: 'Affiliation', later: 'Plus tard' },
      ],
    },
    {
      title: 'PLATEFORME',
      items: [
        { href: '/alerts', icon: MoneySend01Icon, label: "Centre d'alertes" },
        { href: '/support', icon: BubbleChatIcon, label: 'Support et FAQ', count: counts.support },
        { href: '/monitoring', icon: Alert02Icon, label: 'Monitoring', count: counts.errors, red: true },
        { href: '/maintenance', icon: Wrench01Icon, label: 'Maintenance' },
        { href: '/settings', icon: Settings02Icon, label: 'Réglages' },
        ...(admin.role === 'super_admin' ? [{ href: '/journal', icon: Clock01Icon, label: 'Journal' }] : []),
      ],
    },
  ];
  const prod = process.env.NODE_ENV === 'production';
  const logo = <Svg art={lockup} role="img" aria-label="Koeda" style={{ height: 22, width: 'auto', color: 'var(--text)' }} />;
  const nav = (
    <nav aria-label="Console" style={{ display: 'grid', gap: 1 }}>
      {groups.map((g) => (
        <div key={g.title} style={{ display: 'grid', gap: 1 }}>
          <div className="nav-h">{g.title}</div>
          {g.items.map((l) => (
            <NavLink key={l.href} {...l} />
          ))}
        </div>
      ))}
    </nav>
  );
  const foot = (
    <div className="side-foot">
      <div className="trial">
        <b style={{ display: 'flex', gap: 6, alignItems: 'center' }}><i className="live" />{prod ? 'Production' : 'Développement'}</b>
        <span className="muted">Application {appPkg.version} · app livreur {driverPkg.version}</span>
      </div>
      <div className="me">
        <span className="avatar">{initials(admin.name)}</span>
        <div style={{ minWidth: 0 }}>
          <b style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{admin.name}</b>
          <div className="muted" style={{ fontSize: 12 }}>{admin.role === 'super_admin' ? 'Super admin' : 'Support'}</div>
        </div>
      </div>
      <SignOut />
    </div>
  );
  return (
    <div className="app">
      <aside className="side">
        <div className="kside">{logo}</div>
        <SearchButton />
        {nav}
        {foot}
      </aside>
      <div className="main">
        <div className="mtop">
          <MobileMenu>
            <div className="side" style={{ display: 'flex', position: 'static', height: '100%' }}>
              <div className="kside">{logo}</div>
              {nav}
              {foot}
            </div>
          </MobileMenu>
          <Svg art={lockup} role="img" aria-label="Koeda" style={{ height: 20, width: 'auto', flex: 'none', color: 'var(--text)' }} />
          <span style={{ flex: 1 }} />
          <SearchIcon />
          <AlertBell alerts={alerts} />
        </div>
        <div className="topb">
          <Search />
          <span className="sp" />
          <PeriodChip />
          <AlertBell alerts={alerts} />
          <span className="avatar" title={admin.name} style={{ width: 32, height: 32, fontSize: 12 }}>{initials(admin.name)}</span>
        </div>
        {maintenance && (
          <div className="alert-bar danger" role="status">
            <span className="alert-bar-txt"><b>Maintenance active</b><span>{maintenance}</span></span>
          </div>
        )}
        <main className="page"><BackLink />{children}</main>
      </div>
    </div>
  );
}
