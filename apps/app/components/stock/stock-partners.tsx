'use client';
import { PackageReceiveIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import type { StockPartner } from '@/lib/stock-data';
import { Crumb } from '../shell/crumb';

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('');

/** Arrivée sur Stock (décision du 28/11, style A-19) : on choisit un partenaire avant de voir son stock (A-27). */
export function StockPartners({ partners, timezone }: { partners: StockPartner[]; timezone: string }) {
  const t = useTranslations('stock');
  const tp = useTranslations('partners');
  const locale = useLocale();
  const day = (iso: string) => new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: timezone }).format(new Date(iso));
  return (
    <>
      <div className="pgh">
        <div>
          <Crumb path={['section', 'stock']} />
          <h1>{t('menu')}</h1>
          <p className="sub">{t('chooseLead', { n: partners.length })}</p>
        </div>
      </div>
      {partners.length === 0 ? (
        <div className="card card-b" style={{ textAlign: 'center', padding: 32 }}>
          <b>{t('noPartner')}</b>
          <p className="muted">{t('noPartnerHelp')}</p>
        </div>
      ) : (
        <div className="card" style={{ overflowX: 'auto' }}>
          <table className="tbl num">
            <thead>
              <tr>
                <th>{tp('partner')}</th>
                <th className="r">{t('colProducts')}</th>
                <th className="r">{t('cols.depot')}</th>
                <th className="r hm">{t('cols.drivers')}</th>
                <th className="hm">{t('cols.state')}</th>
                <th className="r hm">{t('lastReceipt')}</th>
              </tr>
            </thead>
            <tbody>
              {partners.map((p) => (
                <tr key={p.id}>
                  <td>
                    <Link href={`/stock?partner=${p.id}`} className="who" style={{ color: 'inherit', textDecoration: 'none' }}>
                      <span className="avatar">{initials(p.name)}</span>
                      <span>
                        <b>{p.name}</b>
                        <span className="muted" style={{ display: 'block' }}>{tp(`types.${p.type}` as never)}</span>
                      </span>
                    </Link>
                  </td>
                  <td className="r">{p.products}</td>
                  <td className="r">{p.depot}</td>
                  <td className="r hm">{p.withDrivers}</td>
                  <td className="hm">{p.below ? <span className="st err">{t('belowCount', { n: p.below })}</span> : <span className="st ok">{t('states.ok')}</span>}</td>
                  <td className="r hm muted">
                    {p.lastReceipt ? day(p.lastReceipt) : '—'}
                    <Link className="menu-btn" style={{ marginLeft: 8 }} href={`/stock/receipt?partner=${p.id}`} title={t('receipt')} aria-label={`${t('receipt')} · ${p.name}`}>
                      <HugeiconsIcon icon={PackageReceiveIcon} className="ico" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
