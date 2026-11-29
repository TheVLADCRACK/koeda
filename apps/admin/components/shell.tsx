import { Alert02Icon, BubbleChatIcon, Coins01Icon, DashboardSquare01Icon, GiftIcon, Home01Icon, Settings02Icon, Wrench01Icon, ListViewIcon } from '@hugeicons/core-free-icons';
import { lockup } from '@koeda/ui/illustrations';
import type { ReactNode } from 'react';
import type { Admin } from '@/lib/auth';
import { NavLink } from './nav-link';
import { Search, SignOut } from './search';
import { Svg } from './svg';

const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('');

/** Coque de la console (CDC § 8.17.1) : Pilotage, Revenus, Plateforme. */
export function ConsoleShell({ admin, maintenance, children }: { admin: Admin; maintenance: string | null; children: ReactNode }) {
  const groups = [
    { title: 'PILOTAGE', items: [{ href: '/', icon: DashboardSquare01Icon, label: "Vue d'ensemble", exact: true }, { href: '/agencies', icon: Home01Icon, label: 'Agences' }] },
    { title: 'REVENUS', items: [{ href: '/billing', icon: Coins01Icon, label: 'Abonnements et paiements' }, { href: '/referrals', icon: GiftIcon, label: 'Parrainage' }] },
    {
      title: 'PLATEFORME',
      items: [
        { href: '/support', icon: BubbleChatIcon, label: 'Support et FAQ' },
        { href: '/monitoring', icon: Alert02Icon, label: 'Monitoring' },
        { href: '/maintenance', icon: Wrench01Icon, label: 'Maintenance' },
        { href: '/settings', icon: Settings02Icon, label: 'Réglages' },
        ...(admin.role === 'super_admin' ? [{ href: '/journal', icon: ListViewIcon, label: 'Journal' }] : []),
      ],
    },
  ];
  return (
    <div className="app">
      <aside className="side">
        <div className="kside">
          <Svg art={lockup} role="img" aria-label="Koeda" style={{ height: 22, width: 'auto', color: 'var(--text)' }} />
          <span>Console</span>
        </div>
        <nav aria-label="Console" style={{ display: 'grid', gap: 1, marginTop: 10 }}>
          {groups.map((g) => (
            <div key={g.title} style={{ display: 'grid', gap: 1 }}>
              <div className="nav-h">{g.title}</div>
              {g.items.map((l) => (
                <NavLink key={l.href} {...l} />
              ))}
            </div>
          ))}
        </nav>
        <div className="side-foot">
          <div className="me">
            <span className="avatar">{initials(admin.name)}</span>
            <div style={{ minWidth: 0 }}>
              <b style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{admin.name}</b>
              <div className="muted" style={{ fontSize: 12 }}>{admin.role === 'super_admin' ? 'Super admin' : 'Support'}</div>
            </div>
          </div>
          <SignOut />
        </div>
      </aside>
      <div className="main">
        <div className="topb">
          <Search />
          <span className="sp" />
        </div>
        {maintenance && (
          <div className="alert-bar danger" role="status">
            <span className="alert-bar-txt"><b>Maintenance active</b><span>{maintenance}</span></span>
          </div>
        )}
        <main className="page">{children}</main>
      </div>
    </div>
  );
}
