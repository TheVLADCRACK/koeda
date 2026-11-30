import { can } from '@koeda/core';
import { Archive02Icon, ChartHistogramIcon, Coins01Icon, Package02Icon, DashboardSquare01Icon, Invoice01Icon, MoneySend01Icon, HandshakeIcon, Clock01Icon, Alert02Icon, LockKeyIcon, KanbanIcon, Motorbike02Icon, Settings02Icon, UserGroupIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { getLocale, getTranslations } from 'next-intl/server';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { shellSubscription } from '@/lib/billing';
import { currentMaintenance } from '@/lib/ops';
import { env } from '@/lib/env';
import { LockWall } from '../billing/lock-wall';
import { AlertBar } from './alert-bar';
import { Announcement } from './announcement';
import { SupportButton, SupportLink } from './support';
import { Bell } from './bell';
import { inAgency } from '@/lib/membership';
import { schema } from '@koeda/db';
import { and, eq, isNull, sql } from 'drizzle-orm';
import type { Membership } from '@/lib/membership';
import { LangSwitch } from '../auth/lang-switch';
import { SignOutButton } from '../auth/sign-out';
import { NavLink } from './nav-link';
import { NotificationBanner } from './notification-banner';
import { ReminderAlerts } from '../orders/reminders';
import { BackLink } from './back';
import { LiveUpdates } from './live';

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');

/**
 * Coquille du back-office (A-12). Seules les entrées des modules livrés apparaissent :
 * chaque lot ajoute les siennes (décision du 21/11).
 */
// Bandeau d'abonnement (A-40) : J-7 (J-14 sur plusieurs mois) puis expiration jusqu'au blocage, propriétaire seulement.
async function SubscriptionBar({ sub }: { sub: Awaited<ReturnType<typeof shellSubscription>> }) {
  const t = await getTranslations('billing');
  const { state, trial } = sub;
  if (!state.reminder) return null;
  const soon = state.reminder === 'soon';
  const title = soon ? t(trial ? 'banner.trialSoon' : 'banner.soon', { n: state.daysLeft }) : t(trial ? 'banner.trialExpired' : 'banner.expired');
  const text = soon ? t('banner.soonText') : t('banner.expiredText', { n: Math.max(1, 7 + state.daysLeft) });
  return (
    <AlertBar icon={Clock01Icon} tone={soon ? 'warning' : 'danger'} title={title} text={text}
      action={<Link className="btn btn-primary btn-sm" href="/settings/billing">{t(trial ? 'banner.subscribe' : 'banner.renew')}</Link>} />
  );
}

export async function AppShell({ membership, userName, children }: { membership: Membership; userName: string; children: ReactNode }) {
  const t = await getTranslations('shell');
  const tn = await getTranslations('network');
  const tp = await getTranslations('pipeline');
  const ta = await getTranslations('archives');
  const tc = await getTranslations('cash');
  const tst = await getTranslations('stock');
  const tsta = await getTranslations('stats');
  const ts = await getTranslations('statements');
  const tpay = await getTranslations('payouts');
  const tb = await getTranslations('billing');
  const { agency, member } = membership;
  const sub = await shellSubscription(membership);
  const maintenance = (await currentMaintenance('backoffice')) ?? (await currentMaintenance('payments'));
  const tsup = await getTranslations('support');
  const [unread, notifs, orderSound, waiting] = await inAgency(agency.id, member.userId, async (tx) => [
    (await tx.select({ id: schema.supportConversations.id }).from(schema.supportConversations).where(and(eq(schema.supportConversations.unreadByAgency, true), isNull(schema.supportConversations.partnerId), isNull(schema.supportConversations.driverId)))).length,
    (await tx.select({ id: schema.notifications.id }).from(schema.notifications).where(and(eq(schema.notifications.userId, member.userId), isNull(schema.notifications.readAt)))).length,
    (await tx.select({ prefs: schema.notificationPrefs.prefs }).from(schema.notificationPrefs).where(eq(schema.notificationPrefs.userId, member.userId)))[0]?.prefs.partner_order?.sound !== false,
    // Pastille rouge du Pipeline (A-12) : commandes « En attente », recalculée à chaque événement en direct.
    (await tx.select({ n: sql<number>`count(*)::int` }).from(schema.orders).where(and(eq(schema.orders.agencyId, agency.id), eq(schema.orders.status, 'pending'))))[0]?.n ?? 0,
  ] as const);
  const tops = await getTranslations('ops');
  const locale = (await getLocale()) === 'en' ? 'en' : 'fr';
  const days = sub.state.status === 'grace' ? tb('graceLeft', { n: Math.max(1, sub.state.daysLeft + 7) }) : tb('daysLeft', { n: Math.max(0, sub.state.daysLeft) });
  const chip = member.isOwner && (sub.trial || sub.state.reminder) && sub.state.status !== 'blocked';
  const actor = { isOwner: member.isOwner, permissions: member.permissions };
  // Sections du menu (A-12) ; une entrée n'apparaît que si son écran existe et que la permission est accordée.
  const sections = [
    {
      title: tn('orders'),
      items: [
        <NavLink key="home" href="/" icon={DashboardSquare01Icon} label={t('dashboard')} />,
        can(actor, 'orders.view') && <NavLink key="pipeline" href="/orders" icon={KanbanIcon} label={tp('menu')} exact badge={waiting} />,
        can(actor, 'orders.archives') && <NavLink key="archives" href="/orders/archives" icon={Archive02Icon} label={ta('menu')} />,
      ].filter(Boolean),
    },
    {
      title: tc('section'),
      items: [
        can(actor, 'cash.view') && <NavLink key="cash" href="/cash" icon={Coins01Icon} label={tc('menu')} />,
        can(actor, 'payouts.view') && <NavLink key="statements" href="/statements" icon={Invoice01Icon} label={ts('menu')} />,
        can(actor, 'payouts.view') && <NavLink key="payouts" href="/payouts" icon={MoneySend01Icon} label={tpay('menu')} />,
      ].filter(Boolean),
    },
    {
      title: tn('section'),
      items: [
        can(actor, 'partners.view') && <NavLink key="partners" href="/partners" icon={HandshakeIcon} label={tn('partners')} />,
        can(actor, 'drivers.view') && <NavLink key="drivers" href="/drivers" icon={Motorbike02Icon} label={tn('drivers')} />,
        can(actor, 'stock.view') && <NavLink key="stock" href="/stock" icon={Package02Icon} label={tst('menu')} />,
      ].filter(Boolean),
    },
    {
      title: tn('steering'),
      items: [
        can(actor, 'reports.finance') && <NavLink key="stats" href="/stats" icon={ChartHistogramIcon} label={tsta('menu')} />,
        (can(actor, 'settings.team') || can(actor, 'settings.hr') || can(actor, 'settings.journal')) && (
          <NavLink key="team" href={can(actor, 'settings.team') ? '/team' : can(actor, 'settings.hr') ? '/team/hr' : '/team/journal'} icon={UserGroupIcon} label={t('team')} />
        ),
      ].filter(Boolean),
    },
  ].filter((section) => section.items.length > 0);
  const links = sections.flatMap((section) => section.items);
  return (
    <div className="app">
      <aside className="side">
        <div className="ag">
          <span className="ag-logo" aria-hidden="true">{agency.orderPrefix}</span>
          <div>
            <b>{agency.name}</b>
            <span>{agency.city}</span>
          </div>
        </div>
        <nav aria-label={t('menu')} style={{ display: 'grid', gap: 1 }}>
          {sections.map((section) => (
            <div key={section.title} style={{ display: 'grid', gap: 1 }}>
              <div className="nav-h">{section.title}</div>
              {section.items}
            </div>
          ))}
        </nav>
        <div className="side-foot">
          {chip && (
            <Link className={`trial ${sub.state.reminder ? 'warn' : ''}`} href="/settings/billing">
              <b>{tb(sub.trial ? 'chipTrial' : 'chip', { plan: tb(`plans.${sub.state.plan}`), days })}</b>
              {sub.trial && <div className="bar"><i style={{ width: `${Math.min(100, Math.max(4, ((14 - sub.state.daysLeft) / 14) * 100))}%` }} /></div>}
            </Link>
          )}
          <NavLink href="/settings" icon={Settings02Icon} label={t('settings')} />
          <div className="me">
            <span className="avatar">{initials(userName)}</span>
            <div style={{ minWidth: 0 }}>
              <b style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{userName}</b>
              <div className="muted" style={{ fontSize: 12 }}>{member.isOwner ? t('owner') : t('member')}</div>
            </div>
          </div>
          <SignOutButton />
        </div>
      </aside>
      <div className="main">
        <div className="mtop">
          <span className="ag-logo" style={{ width: 28, height: 28 }} aria-hidden="true">{agency.orderPrefix}</span>
          <b style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{agency.name}</b>
          <LangSwitch />
          <SignOutButton compact />
        </div>
        <nav className="mnav" aria-label={t('menu')}>
          {links}
          <NavLink href="/settings" icon={Settings02Icon} label={t('settings')} />
        </nav>
        <div className="topb">
          <span className="sp" />
          <Bell unread={notifs} />
          <SupportButton unread={unread} />
        </div>
        {maintenance && <AlertBar icon={Alert02Icon} tone="danger" title={tops('maintenance')} text={maintenance.message[locale]} />}
        {member.isOwner && <SubscriptionBar sub={sub} />}
        <NotificationBanner vapidKey={env().VAPID_PUBLIC_KEY ?? null} />
        <Announcement />
        {can(actor, 'orders.view') && <ReminderAlerts />}
        {can(actor, 'orders.view') && <LiveUpdates userId={member.userId} orderSound={orderSound} />}
        <main className="page">
          {membership.suspended ? (
            <div className="card card-b" style={{ maxWidth: 520, margin: '40px auto', textAlign: 'center' }}>
              <HugeiconsIcon icon={LockKeyIcon} className="ico" style={{ width: 36, height: 36, margin: '0 auto', color: 'var(--danger)' }} />
              <h2 style={{ margin: '10px 0 4px' }}>{tops('suspendedTitle')}</h2>
              <p className="muted">{tops('suspendedText')}</p>
              <SupportLink label={tsup('contact')} primary />
            </div>
          ) : sub.prices ? (
            <LockWall plan={sub.state.plan} trial={sub.trial} prices={sub.prices} currency={sub.currency} isOwner={member.isOwner}>{children}</LockWall>
          ) : (
            <>
              <BackLink />
              {children}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
