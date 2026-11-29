'use client';
import { PLAN_LIMITS, PLANS, type Plan } from '@koeda/core';
import { ArrowRight02Icon, CrownIcon, LockKeyIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { BillSwitch, PlanCard } from './plans';
import { SupportLink } from '../shell/support';

/**
 * Blocage à J+7 (A-40) : interfaces floutées et inertes, sauf la page Abonnement.
 * La formule actuelle est proposée au renouvellement et la formule supérieure mise en avant.
 */
export function LockWall({ plan, trial, prices, currency, isOwner, children }: { plan: Plan; trial: boolean; prices: Record<Plan, number>; currency: string; isOwner: boolean; children: ReactNode }) {
  const t = useTranslations('billing');
  const ts = useTranslations('support');
  const [yearly, setYearly] = useState(true);
  const path = usePathname();
  if (path.startsWith('/settings/billing')) return children;
  const higher = PLANS[PLANS.indexOf(plan) + 1];
  const go = (p: Plan) => `/settings/billing?plan=${p}&yearly=${yearly ? 1 : 0}`;
  const lim = (p: Plan) => t('lock.limits', { drivers: PLAN_LIMITS[p].drivers ?? t('unlimited'), users: PLAN_LIMITS[p].users ?? t('unlimited') });
  return (
    <>
      <div inert style={{ filter: 'blur(4px)', pointerEvents: 'none', userSelect: 'none' }} aria-hidden="true">{children}</div>
      <div className="lockwall" role="dialog" aria-modal="true" aria-labelledby="lock-title">
        <div className="inner">
          <HugeiconsIcon icon={LockKeyIcon} className="ico" />
          <h2 id="lock-title">{trial ? t('lock.trialTitle') : t('lock.title', { plan: t(`plans.${plan}`) })}</h2>
          <p className="muted">{isOwner ? (higher ? t('lock.text') : t('lock.textTop')) : t('lock.askOwner')}</p>
          {!isOwner && <SupportLink label={ts('contact')} />}
          {isOwner && (
            <>
              <div style={{ margin: '14px 0 18px' }}>
                <BillSwitch yearly={yearly} onChange={setYearly} />
              </div>
              <div className={higher ? 'upg' : ''} style={higher ? undefined : { maxWidth: 360, margin: 'auto', textAlign: 'left' }}>
                <PlanCard
                  plan={plan}
                  monthly={prices[plan]}
                  currency={currency}
                  yearly={yearly}
                  variant="cur"
                  features="none"
                  head={
                    <>
                      <span className="cap">{t('lock.yours')}</span>
                      <b style={{ fontSize: 16 }}>{t(`plans.${plan}`)}</b>
                      <span className="muted" style={{ fontSize: 13 }}>{lim(plan)}</span>
                    </>
                  }
                  action={<Link className={`btn btn-block ${higher ? 'btn-secondary' : 'btn-primary'}`} href={go(plan)}>{t('renew', { plan: t(`plans.${plan}`) })}</Link>}
                />
                {higher && (
                  <>
                    <div className="upg-arrow" aria-hidden="true"><HugeiconsIcon icon={ArrowRight02Icon} className="ico" /></div>
                    <PlanCard
                      plan={higher}
                      monthly={prices[higher]}
                      currency={currency}
                      yearly={yearly}
                      variant="up"
                      head={
                        <>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                            <span className="upbadge"><HugeiconsIcon icon={CrownIcon} className="ico" />{t('lock.higher')}</span>
                            <span className="cap">{t('lock.advice')}</span>
                          </div>
                          <b style={{ fontSize: 20, marginTop: 6 }}>{t(`plans.${higher}`)}</b>
                        </>
                      }
                      action={
                        <Link className="btn btn-primary btn-block" href={go(higher)}>
                          <HugeiconsIcon icon={CrownIcon} className="ico" />
                          {t('upgrade', { plan: t(`plans.${higher}`) })}
                        </Link>
                      }
                    />
                  </>
                )}
              </div>
              <p className="muted" style={{ fontSize: 13, marginTop: 16 }}>
                {t('lock.footer')} <Link className="link" href="/settings/billing">{t('lock.myLink')}</Link> · {t('lock.driverNote')}
              </p>
            </>
          )}
        </div>
      </div>
    </>
  );
}
