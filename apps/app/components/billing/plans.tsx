'use client';
import { formatMoney, planPrice, type Plan } from '@koeda/core';
import { ArrowDown01Icon, CrownIcon, Tick02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

export const useMoney = (currency: string) => {
  const locale = useLocale();
  return (n: number) => formatMoney(n, currency, 0, locale); // FCFA : sans décimales
};

/** Interrupteur Mensuel / Annuel (annuel mis en avant). */
export function BillSwitch({ yearly, onChange }: { yearly: boolean; onChange: (y: boolean) => void }) {
  const t = useTranslations('billing');
  return (
    <span className="seg2" role="radiogroup" aria-label={t('formulas')}>
      {[false, true].map((y) => (
        <label key={String(y)}>
          <input type="radio" name="bill" checked={yearly === y} onChange={() => onChange(y)} />
          {t(y ? 'yearly' : 'monthly')}
        </label>
      ))}
    </span>
  );
}

/** Carte de formule (A-38, A-40) : prix par mois en grand ; en annuel, ancien prix barré, total et économie. */
export function PlanCard({
  plan,
  monthly,
  currency,
  yearly,
  variant,
  head,
  features = 'feat',
  action,
  inclOpen,
  onToggleIncl,
}: {
  plan: Plan;
  monthly: number;
  currency: string;
  yearly: boolean;
  variant?: 'rec' | 'cur' | 'up';
  head?: ReactNode;
  features?: 'feat' | 'none' | 'incl';
  action: ReactNode;
  inclOpen?: boolean;
  onToggleIncl?: () => void;
}) {
  const t = useTranslations('billing');
  const money = useMoney(currency);
  const year = planPrice(monthly, 12);
  return (
    <div className={`plan ${variant ?? ''}`}>
      {head ?? <b>{t(`plans.${plan}`)}</b>}
      {variant !== 'cur' && <span className="muted" style={{ fontSize: 13 }}>{t(variant === 'up' ? 'lock.grow' : `tagline.${plan}`)}</span>}
      <div className="price num">
        {money(yearly ? Math.round(year / 12) : monthly)}
        <small>{t('perMonth')}</small>
      </div>
      {yearly ? (
        <>
          <div className="was num">
            <s>{money(monthly)}</s>
            <span className="save">−20 %</span>
          </div>
          <div className="yr num">{t.rich('billedYearly', { amount: money(year), saved: money(monthly * 12 - year), b: (c) => <b>{c}</b> })}</div>
        </>
      ) : (
        <div className="yr">{t('billedMonthly')}</div>
      )}
      {features !== 'none' &&
        (t.raw(`feat.${plan}`) as string[]).slice(0, features === 'incl' ? 4 : undefined).map((f) => (
          <div key={f} className="feat">
            <HugeiconsIcon icon={variant === 'up' ? CrownIcon : Tick02Icon} className="ico" />
            {f}
          </div>
        ))}
      {features === 'incl' && (
        <details className="incl" open={inclOpen}>
          <summary onClick={(e) => { e.preventDefault(); onToggleIncl?.(); }}>
            {t('seeAll')}
            <HugeiconsIcon icon={ArrowDown01Icon} className="ico" />
          </summary>
          <ul>
            {(t.raw(`incl.${plan}`) as string[]).map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        </details>
      )}
      <div style={{ marginTop: 'auto', paddingTop: 8 }}>{action}</div>
    </div>
  );
}
