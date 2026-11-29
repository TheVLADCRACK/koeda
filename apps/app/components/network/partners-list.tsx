'use client';
import { displayPhone, formatMoney, isHighFailure, normalizePlace, partnerRates } from '@koeda/core';
import { Add01Icon, Download04Icon, Search01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { useState } from 'react';
import type { Partner, PartnerStats } from '@/lib/network-data';
import { Banner } from '../form/fields';
import { Crumb } from '../shell/crumb';

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('');

type Stats = { byPartner: Record<string, PartnerStats>; balances: Record<string, number>; currency: string; decimals: number } | null;
type Sort = 'delivered' | 'fees' | 'failure' | 'name';
const EMPTY: PartnerStats = { received: 0, delivered: 0, failed: 0, cancelledAfterLaunch: 0, launched: 0, fees: 0 };

/** Liste des partenaires (A-19), classée par livraisons sur 30 jours ; indicateurs réservés au droit « Statistiques et soldes ». */
export function PartnersList({ partners, canEdit, stats }: { partners: Partner[]; canEdit: boolean; stats: Stats }) {
  const t = useTranslations('partners');
  const locale = useLocale();
  const [sort, setSort] = useState<Sort>(stats ? 'delivered' : 'name');
  const statOf = (id: string) => stats?.byPartner[id] ?? EMPTY;
  const ratesOf = (id: string) => partnerRates(statOf(id));
  const pct = (r: number | null) => (r === null ? '—' : new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }).format(r));
  const money = (n: number) => (stats ? formatMoney(n, stats.currency, stats.decimals, locale) : '');
  const [query, setQuery] = useState('');
  const [type, setType] = useState('');
  const [status, setStatus] = useState('active');
  const q = normalizePlace(query);
  const digits = query.replace(/\D/g, '');
  const shown = partners
    .filter((p) => (!type || p.type === type) && (!status || p.status === status))
    .filter((p) => !q || normalizePlace(p.displayName).includes(q) || (digits.length >= 3 && p.phone.includes(digits)))
    .sort((a, b) =>
      sort === 'name'
        ? a.displayName.localeCompare(b.displayName)
        : sort === 'fees'
          ? statOf(b.id).fees - statOf(a.id).fees
          : sort === 'failure'
            ? (ratesOf(b.id).failureRate ?? -1) - (ratesOf(a.id).failureRate ?? -1)
            : statOf(b.id).delivered - statOf(a.id).delivered || a.displayName.localeCompare(b.displayName),
    );
  const alerts = stats ? partners.filter((p) => p.status === 'active' && isHighFailure(ratesOf(p.id).failureRate, statOf(p.id).launched)) : [];
  const active = partners.filter((p) => p.status === 'active').length;
  // Export CSV produit dans le navigateur, à partir de la liste affichée (jamais stocké).
  function exportCsv() {
    const cell = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const head = [t('partner'), t('phone'), ...(stats ? [t('delivered30'), t('deliveryRate'), t('failureRate'), t('fees'), t('balance')] : []), t('status')];
    const rows = shown.map((p) => [
      p.displayName,
      p.phone,
      ...(stats ? [statOf(p.id).delivered, pct(ratesOf(p.id).deliveryRate), pct(ratesOf(p.id).failureRate), money(statOf(p.id).fees), money(stats.balances[p.id] ?? 0)] : []),
      t(`statuses.${p.status}` as never),
    ]);
    const blob = new Blob(['\ufeff' + [head, ...rows].map((r) => r.map(cell).join(';')).join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `${t('csvFile')}.csv` });
    a.click();
    URL.revokeObjectURL(a.href);
  }

  return (
    <>
      <div className="pgh">
        <div>
          <Crumb path={['section',  'partners']} />
          <h1>{t('title')}</h1>
          <p className="sub">{t(stats ? 'subtitleRanked' : 'subtitle', { count: active })}</p>
        </div>
        <div className="acts">
          {partners.length > 0 && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={exportCsv}>
              <HugeiconsIcon icon={Download04Icon} className="ico" />
              {t('export')}
            </button>
          )}
          {canEdit && (
            <Link className="btn btn-primary btn-sm" href="/partners/new">
              <HugeiconsIcon icon={Add01Icon} className="ico" />
              {t('add')}
            </Link>
          )}
        </div>
      </div>
      {partners.length === 0 ? (
        <div className="card card-b" style={{ textAlign: 'center', padding: 40 }}>
          <h2 style={{ fontSize: 18, fontWeight: 600 }}>{t('emptyTitle')}</h2>
          <p className="muted" style={{ margin: '4px 0 16px' }}>{t('emptyText')}</p>
          {canEdit && <Link className="btn btn-primary" href="/partners/new">{t('add')}</Link>}
        </div>
      ) : (
        <>
          {alerts.map((p) => (
            <div key={p.id} style={{ marginBottom: 12 }}>
              <Banner tone="warn">{t('highFailure', { name: p.displayName, rate: pct(ratesOf(p.id).failureRate) })}</Banner>
            </div>
          ))}
          <div className="toolbar">
            <div className="input srch">
              <HugeiconsIcon icon={Search01Icon} className="ico muted" />
              <input type="search" aria-label={t('search')} placeholder={t('search')} value={query} onChange={(e) => setQuery(e.target.value)} />
            </div>
            <div className="input" style={{ width: 'auto' }}>
              <select aria-label={t('allTypes')} value={type} onChange={(e) => setType(e.target.value)}>
                <option value="">{t('allTypes')}</option>
                {(['ecommerce', 'restaurant', 'shop', 'pharmacy', 'other'] as const).map((k) => (
                  <option key={k} value={k}>{t(`types.${k}`)}</option>
                ))}
              </select>
            </div>
            <div className="input" style={{ width: 'auto' }}>
              <select aria-label={t('allStatuses')} value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="">{t('allStatuses')}</option>
                {(['active', 'suspended', 'archived'] as const).map((k) => (
                  <option key={k} value={k}>{t(`statuses.${k}`)}</option>
                ))}
              </select>
            </div>
            {stats && (
              <div className="input" style={{ width: 'auto' }}>
                <select aria-label={t('sortLabel')} value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
                  {(['delivered', 'fees', 'failure', 'name'] as const).map((k) => (
                    <option key={k} value={k}>{t(`sort.${k}`)}</option>
                  ))}
                </select>
              </div>
            )}
          </div>
          <div className="card">
            <table className="tbl">
              <thead>
                <tr>
                  <th>{t('partner')}</th>
                  {stats ? (
                    <>
                      <th className="r">{t('delivered30')}</th>
                      <th className="r hm">{t('deliveryRate')}</th>
                      <th className="r hm">{t('failureRate')}</th>
                      <th className="r hm">{t('fees')}</th>
                      <th className="r hm">{t('balance')}</th>
                    </>
                  ) : (
                    <>
                      <th className="hm">{t('phone')}</th>
                      <th className="hm">{t('payout')}</th>
                    </>
                  )}
                  {!stats && <th>{t('status')}</th>}
                </tr>
              </thead>
              <tbody>
                {shown.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <Link href={`/partners/${p.id}`} className="who" style={{ color: 'inherit', textDecoration: 'none' }}>
                        <span className="avatar" style={{ borderRadius: 10 }}>{initials(p.displayName)}</span>
                        <span style={{ minWidth: 0 }}>
                          <b>{p.displayName}</b>
                          <span className="muted" style={{ display: 'block' }}>{t(`types.${p.type}` as never)}{p.stockEnabled ? ` · ${t('withStock')}` : ''}</span>
                        </span>
                      </Link>
                    </td>
                    {stats ? (
                      <>
                        <td className="r num">{statOf(p.id).delivered}</td>
                        <td className="r num hm">{pct(ratesOf(p.id).deliveryRate)}</td>
                        <td className="r num hm">
                          {ratesOf(p.id).failureRate === null ? '—' : (
                            <span className={`st ${isHighFailure(ratesOf(p.id).failureRate, statOf(p.id).launched) ? 'err' : (ratesOf(p.id).failureRate ?? 0) >= 0.05 ? 'warn' : 'ok'}`}>{pct(ratesOf(p.id).failureRate)}</span>
                          )}
                        </td>
                        <td className="r num hm">{money(statOf(p.id).fees)}</td>
                        <td className="r num hm" style={(stats.balances[p.id] ?? 0) < 0 ? { color: 'var(--danger-text)', fontWeight: 600 } : undefined}>{money(stats.balances[p.id] ?? 0)}</td>
                      </>
                    ) : (
                      <>
                        <td className="hm num">{displayPhone(p.phone)}</td>
                        <td className="hm num">{p.payouts[0] ? `${p.payouts[0].operatorName} · ${displayPhone(p.payouts[0].number)}` : '—'}</td>
                      </>
                    )}
                    {!stats && (
                    <td>
                        <span className={`pill2${p.status === 'active' ? ' accent' : p.status === 'suspended' ? ' warn' : ''}`}>
                          {t(`statuses.${p.status}` as never)}
                        </span>
                      </td>
                    )}
                  </tr>
                ))}
                {shown.length === 0 && (
                  <tr>
                    <td colSpan={stats ? 6 : 4} className="muted">{t('noResult')}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
