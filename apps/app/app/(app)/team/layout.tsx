import { Briefcase01Icon, Clock01Icon, MoneyBag02Icon, UserGroupIcon } from '@hugeicons/core-free-icons';
import { can } from '@koeda/core';
import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { NavLink } from '@/components/shell/nav-link';
import { currentSession } from '@/lib/auth-page';
import { getMembership } from '@/lib/membership';

/** Pilotage › Équipe et RH (A-33–A-36) : rail d'icônes (CDC § 8.20), selon les droits de chacun. */
export default async function TeamLayout({ children }: { children: ReactNode }) {
  const t = await getTranslations('hr');
  const session = (await currentSession())!;
  const m = (await getMembership(session.user.id))!;
  const actor = { isOwner: m.member.isOwner, permissions: m.member.permissions };
  const tabs = [
    can(actor, 'settings.team') && { href: '/team', label: t('tabs.team'), icon: UserGroupIcon },
    can(actor, 'settings.hr') && { href: '/team/hr', label: t('tabs.hr'), icon: Briefcase01Icon },
    can(actor, 'settings.hr') && { href: '/team/payroll', label: t('tabs.payroll'), icon: MoneyBag02Icon },
    can(actor, 'settings.journal') && { href: '/team/journal', label: t('tabs.journal'), icon: Clock01Icon },
  ].filter(Boolean) as { href: string; label: string; icon: Parameters<typeof NavLink>[0]['icon'] }[];
  if (tabs.length <= 1) return <>{children}</>;
  return (
    <div className="setgrid ionly">
      <nav className="setnav ionly" aria-label={t('tabs.team')}>
        {tabs.map(({ href, label, icon }) => (
          <NavLink key={href} className="snav" href={href} icon={icon} label={label} exact />
        ))}
      </nav>
      <div>{children}</div>
    </div>
  );
}
