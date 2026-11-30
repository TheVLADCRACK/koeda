'use client';

import { CheckmarkCircle02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useState } from 'react';
import type { Dict } from '@/content';
import { APP_URL } from '@/lib/site';

type Plans = Record<'essentiel' | 'pro' | 'business', number>;
const fmt = (n: number, lang: string) => `${new Intl.NumberFormat(lang === 'fr' ? 'fr-FR' : 'en-US').format(n).replace(/ | /g, ' ')} F`;

/** Cartes de tarifs avec bascule mensuel / annuel. Prix lus dans l'app (props) ; rien n'est écrit en dur. */
export function PricingCards({ t, lang, plans, discount, placement }: { t: Dict['pricing']; lang: 'fr' | 'en'; plans: Plans | null; discount: number; placement: string }) {
  const [yearly, setYearly] = useState(true); // annuel par défaut (économie visible)
  const ids = ['essentiel', 'pro', 'business'] as const;
  return (
    <div className="pc">
      <div className="pc-toggle" role="group" aria-label={`${t.monthly} / ${t.yearly}`}>
        <button type="button" aria-pressed={!yearly} onClick={() => setYearly(false)}>{t.monthly}</button>
        <button type="button" aria-pressed={yearly} onClick={() => setYearly(true)}>
          {t.yearly} <span className="pc-save">{t.save}</span>
        </button>
        <span className="pc-thumb" data-on={yearly} aria-hidden="true" />
      </div>
      <div className="pc-grid">
        {ids.map((id, i) => {
          const p = t.plans[id];
          const monthly = plans?.[id];
          const shown = monthly && yearly ? Math.round((monthly * 12 * (1 - discount)) / 12) : monthly;
          const q = new URLSearchParams({ lang, plan: id });
          return (
            <article key={id} className={`pc-card rv ${id === 'pro' ? 'pc-pro' : ''}`} style={{ '--d': `${i * 80}ms` } as React.CSSProperties}>
              {id === 'pro' && <span className="pc-badge">{t.recommended}</span>}
              <h3>{p.name}</h3>
              <p className="pc-for">{p.for}</p>
              <div className="pc-price" aria-live="polite">
                {shown ? (
                  <>
                    {yearly && monthly && <s className="pc-old">{fmt(monthly, lang)}</s>}
                    <b className="num" key={`${id}${yearly}`}>{fmt(shown, lang)}</b>
                    <span>{t.perMonth}</span>
                  </>
                ) : (
                  <b>—</b>
                )}
              </div>
              <p className="pc-yearly">{yearly && monthly ? t.yearlyTotal.replace('{total}', fmt(Math.round(monthly * 12 * (1 - discount)), lang)) : ' '}</p>
              <a href={`${APP_URL}/signup?${q}`} className={`btn btn-block ${id === 'pro' ? 'btn-primary' : 'btn-secondary'}`} data-signup={placement} data-plan={id}>
                {t.choose}
              </a>
              <ul>
                {p.features.map((f) => (
                  <li key={f}><HugeiconsIcon icon={CheckmarkCircle02Icon} className="ico" strokeWidth={1.5} />{f}</li>
                ))}
              </ul>
            </article>
          );
        })}
      </div>
    </div>
  );
}
