'use client';
import { formatMoney } from '@koeda/core';
import { Download04Icon, Search01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useLocale, useTranslations } from 'next-intl';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { JournalData, JournalEntry, JournalFilters } from '@/lib/journal-data';
import { downloadCsv } from '../money/csv';

const MONEY_KEYS = ['amount', 'net'];

/** Journal d'activité (A-46) : filtres dans l'adresse, recherche et pages calculées côté serveur. */
export function Journal({ data, filters }: { data: JournalData; filters: JournalFilters }) {
  const t = useTranslations('journal');
  const tf = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const path = usePathname();
  const [q, setQ] = useState(filters.q);

  const go = (patch: Partial<Record<keyof JournalFilters, string>>) => {
    const next = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...filters, before: '', ...patch })) if (v && !(k === 'period' && v === 'today')) next.set(k, String(v));
    router.replace(next.size ? `${path}?${next}` : path, { scroll: false });
  };
  useEffect(() => {
    if (q === filters.q) return;
    const id = setTimeout(() => go({ q }), 350);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- seule la frappe relance la recherche
  }, [q]);

  const text = (e: JournalEntry) => {
    const values = Object.fromEntries(
      Object.entries(e.data).map(([k, v]) => [k, MONEY_KEYS.includes(k) && typeof v === 'number' ? formatMoney(v, data.currency, data.decimals, locale) : (v ?? '—')]),
    );
    const [group, ...rest] = e.kind.split('.');
    const key = `k.${group}.${rest.join('_')}`;
    return t.has(key as never) ? t(key as never, values as never) : t('k.other', { kind: e.kind });
  };
  const when = (iso: string) =>
    new Intl.DateTimeFormat(locale, filters.period === 'today' ? { hour: 'numeric', minute: '2-digit', timeZone: data.timezone } : { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: data.timezone }).format(new Date(iso));

  return (
    <>
      <div className="pgh">
        <div>
          <div className="crumb">{tf('network.steering')} / {tf('hr.section')}</div>
          <h1>{t('title')}</h1>
          <p className="sub">{t('subtitle')}</p>
        </div>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          disabled={!data.entries.length}
          onClick={() => downloadCsv(`${t('file')}-${new Date().toISOString().slice(0, 10)}`, [t('time'), t('who'), t('action')], data.entries.map((e) => [new Date(e.at).toISOString(), e.actor ?? t('system'), text(e)]), t('signature'))}
        >
          <HugeiconsIcon icon={Download04Icon} className="ico" />
          {t('export')}
        </button>
      </div>
      <div className="toolbar">
        <div className="input srch">
          <HugeiconsIcon icon={Search01Icon} className="ico" style={{ color: 'var(--text-muted)' }} />
          <input type="search" aria-label={t('search')} placeholder={t('search')} value={q} maxLength={80} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="input" style={{ width: 'auto' }}>
          <select aria-label={t('everyone')} value={filters.actor} onChange={(e) => go({ actor: e.target.value })}>
            <option value="">{t('everyone')}</option>
            {data.actors.map((a) => (
              <option key={a.id} value={a.id}>{a.name}</option>
            ))}
          </select>
        </div>
        <div className="input" style={{ width: 'auto' }}>
          <select aria-label={t('allActions')} value={filters.group} onChange={(e) => go({ group: e.target.value })}>
            <option value="">{t('allActions')}</option>
            {(['orders', 'money', 'stock', 'team'] as const).map((g) => (
              <option key={g} value={g}>{t(`groups.${g}`)}</option>
            ))}
          </select>
        </div>
        <div className="input" style={{ width: 'auto' }}>
          <select aria-label={t('periods.today')} value={filters.period} onChange={(e) => go({ period: e.target.value })}>
            {(['today', 'week', 'month'] as const).map((p) => (
              <option key={p} value={p}>{t(`periods.${p}`)}</option>
            ))}
          </select>
        </div>
      </div>
      <div className="card" style={{ overflowX: 'auto' }}>
        {data.entries.length ? (
          <table className="tbl">
            <thead>
              <tr>
                <th>{t('time')}</th>
                <th>{t('who')}</th>
                <th>{t('action')}</th>
              </tr>
            </thead>
            <tbody>
              {data.entries.map((e) => (
                <tr key={e.id}>
                  <td className="num muted">{when(e.at)}</td>
                  <td>{e.actor ?? <span className="muted">{t('system')}</span>}</td>
                  <td>{text(e)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="muted" style={{ padding: 16 }}>{t('empty')}</p>
        )}
        {data.nextBefore && (
          <div style={{ padding: 12, textAlign: 'center' }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => router.replace(`${path}?${new URLSearchParams({ ...Object.fromEntries(Object.entries(filters).filter(([, v]) => v)), before: data.nextBefore! })}`)}>
              {t('more')}
            </button>
          </div>
        )}
      </div>
    </>
  );
}
