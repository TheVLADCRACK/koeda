import { BellRingIcon, CreditCardIcon, CheckListIcon, MapPinIcon, Settings02Icon, SmartPhone01Icon, UserBlock01Icon, UserIcon } from '@hugeicons/core-free-icons';
import { can } from '@koeda/core';
import { currentSession } from '@/lib/auth-page';
import { getMembership } from '@/lib/membership';
import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { NavLink } from '@/components/shell/nav-link';

export default async function SettingsLayout({ children }: { children: ReactNode }) {
  const t = await getTranslations('settings');
  const tn = await getTranslations('network');
  const tc = await getTranslations('flags');
  const tb = await getTranslations('billing');
  const tnc = await getTranslations('notifCenter.settings');
  const session = (await currentSession())!;
  const m = (await getMembership(session.user.id))!;
  const actor = { isOwner: m.member.isOwner, permissions: m.member.permissions };
  return (
    <>
      <div className="pgh">
        <h1>{t('title')}</h1>
      </div>
      <div className="setgrid">
        <nav className="setnav" aria-label={t('menu')}>
          {m.member.isOwner && <NavLink className="snav" href="/settings/general" icon={Settings02Icon} label={t('general')} />}
          {can(actor, 'settings.zones') && <NavLink className="snav" href="/settings/zones" icon={MapPinIcon} label={tn('zones')} />}
          {can(actor, 'settings.reasons') && <NavLink className="snav" href="/settings/reasons" icon={CheckListIcon} label={tn('reasons')} />}
          {can(actor, 'orders.view') && <NavLink className="snav" href="/settings/customers" icon={UserBlock01Icon} label={tc('menu')} />}
          <NavLink className="snav" href="/settings/sessions" icon={SmartPhone01Icon} label={t('sessions')} />
          <NavLink className="snav" href="/settings/notifications" icon={BellRingIcon} label={tnc('menu')} />
          {m.member.isOwner && <NavLink className="snav" href="/settings/billing" icon={CreditCardIcon} label={tb('menu')} />}
          <NavLink className="snav" href="/settings/account" icon={UserIcon} label={t('account')} />
        </nav>
        <div className="stack-16">{children}</div>
      </div>
    </>
  );
}
