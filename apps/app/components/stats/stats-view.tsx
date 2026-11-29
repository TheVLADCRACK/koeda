'use client';
import { formatMoney } from '@koeda/core';
import { Calendar03Icon, Download04Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useLocale, useTranslations } from 'next-intl';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import type { StatsData } from '@/lib/stats-data';
import { downloadCsv } from '../money/csv';
import { downloadPdf } from '../money/pdf';
import { Crumb } from '../shell/crumb';

const PERIODS = ['day', 'week', 'month', 'year'] as const;

/** Statistiques (A-44) : indicateurs de la période comparés à la précédente, graphique dessiné dans le navigateur. */
export function StatsView({ data, agency, siteUrl }: { data: StatsData; agency: string; siteUrl: string | null }) {
  const t = useTranslations('stats');
  const locale = useLocale();
  const router = useRouter();
  const path = usePathname();
  const money = (n: number) => formatMoney(n, data.currency, data.decimals, locale);
  const [compare, setCompare] = useState(true);
  const pct = (r: number | null) => (r === null ? t('none') : new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }).format(r));
  const c = data.current;
  const p = data.previous;
  const go = (period: string, anchor = data.anchor) => router.replace(`${path}?${new URLSearchParams({ period, anchor })}`, { scroll: false });
  const label = (from: string, period: string) => {
    const d = new Date(`${from}T12:00:00Z`);
    const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, { ...o, timeZone: 'UTC' }).format(d);
    return period === 'year' ? f({ year: 'numeric' }) : period === 'month' ? f({ month: 'long', year: 'numeric' }) : f({ day: 'numeric', month: 'long', year: 'numeric' });
  };
  const current = label(data.range.from, data.period);
  const previous = label(data.range.prevFrom, data.period);
  const change = (now: number, before: number) => {
    if (!before) return null;
    const r = (now - before) / before;
    return { text: `${r >= 0 ? '▲' : '▼'} ${new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }).format(Math.abs(r))} ${t('vs', { label: previous })}`, up: r >= 0 };
  };
  const pointChange = (now: number | null, before: number | null, goodWhenUp: boolean) => {
    if (now === null || before === null) return null;
    const pts = Math.round((now - before) * 100);
    if (!pts) return null;
    return { text: `${pts > 0 ? '▲' : '▼'} ${t('points', { n: Math.abs(pts) })}`, up: goodWhenUp ? pts > 0 : pts < 0 };
  };
  const months = t('months').split(',');
  const max = Math.max(1, ...data.months);
  const empty = !c.received && !c.delivered && !p.received;
  const moneyRows: [string, number][] = [
    [t('collected'), c.collected],
    [t('revenue'), c.revenue],
    [t('shipment'), -c.shipment],
    [t('paidOut'), c.paidOut],
    [t('gaps'), -c.gaps],
  ];
  const major = (n: number) => String(n / 10 ** data.decimals);

  function csv() {
    downloadCsv(
      `${t('file')}-${data.range.from}`,
      [t('title'), current],
      [
        [t('received'), String(c.received)],
        [t('delivered'), String(c.delivered)],
        [t('deliveryRate'), pct(c.deliveryRate)],
        [t('failureRate'), pct(c.failureRate)],
        [t('margin'), major(c.margin)],
        ...moneyRows.map(([k, v]) => [k, major(v)]),
        ...data.drivers.map((d) => [`${t('driver')} · ${d.name}`, `${d.delivered} · ${pct(d.deliveryRate)} · ${pct(d.failureRate)}`]),
      ],
      `${t('signatureBefore')} Koeda`,
    );
  }

  function pdf() {
    void downloadPdf({
      fileName: `${t('file')}-${data.range.from}.pdf`,
      title: t('title').toUpperCase(),
      subtitle: current,
      agency,
      table: {
        head: [t('driver'), t('delivered'), t('delivery'), t('failure')],
        body: data.drivers.map((d) => [d.name, String(d.delivered), pct(d.deliveryRate), pct(d.failureRate)]),
        right: [1, 2, 3],
      },
      lines: [`${t('received')} : ${c.received}`, `${t('deliveryRate')} : ${pct(c.deliveryRate)}`, `${t('failureRate')} : ${pct(c.failureRate)}`],
      totals: [...moneyRows.map(([k, v]) => ({ label: k, value: money(v) })), { label: t('margin'), value: money(c.margin), strong: true }],
      signature: { before: t('signatureBefore'), word: 'Koeda', url: siteUrl },
      date: new Date(`${data.range.from}T12:00:00Z`),
      id: `S${data.period}${data.range.from}`,
    });
  }

  return (
    <>
      <div className="pgh">
        <div>
          <Crumb path={['steering']} />
          <h1>{t('title')}</h1>
          <p className="sub">{t('subtitle')}</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={csv}>
            <HugeiconsIcon icon={Download04Icon} className="ico" />
            {t('csv')}
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={pdf}>
            <HugeiconsIcon icon={Download04Icon} className="ico" />
            {t('pdf')}
          </button>
        </div>
      </div>
      <div className="toolbar">
        <div className="seg2" role="radiogroup" aria-label={t('title')}>
          {PERIODS.map((k) => (
            <label key={k}>
              <input type="radio" name="period" checked={data.period === k} onChange={() => go(k)} />
              {t(`periods.${k}`)}
            </label>
          ))}
        </div>
        <label className="chip" style={{ position: 'relative', cursor: 'pointer' }}>
          <HugeiconsIcon icon={Calendar03Icon} className="ico" style={{ width: 15, height: 15 }} />
          <span style={{ color: 'var(--text)', fontWeight: 500 }}>{current.charAt(0).toUpperCase() + current.slice(1)} ▾</span>
          <input type="date" aria-label={current} value={data.anchor} max={data.today} onChange={(e) => e.target.value && go(data.period, e.target.value)} style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer' }} />
        </label>
        <button type="button" className={`chip${compare ? ' on' : ''}`} aria-pressed={compare} onClick={() => setCompare(!compare)}>
          {t('compareTo', { label: previous })}
        </button>
      </div>

      {empty ? (
        <div className="card card-b" style={{ textAlign: 'center', padding: 32 }}>
          <b>{t('empty')}</b>
          <p className="muted">{t('emptyHelp')}</p>
        </div>
      ) : (
        <>
          <div className="kpis">
            <Kpi title={t('received')} value={String(c.received)} change={compare ? change(c.received, p.received) : null} />
            <Kpi title={t('deliveryRate')} value={pct(c.deliveryRate)} change={compare ? pointChange(c.deliveryRate, p.deliveryRate, true) : null} />
            <Kpi title={t('failureRate')} value={pct(c.failureRate)} change={compare ? pointChange(c.failureRate, p.failureRate, false) : null} />
            <Kpi title={t('marginOf', { label: current })} value={money(c.margin)} change={compare ? change(c.margin, p.margin) : null} />
          </div>
          <section className="card" style={{ padding: '16px 18px', marginBottom: 16, marginTop: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <b>{t('chart')}</b>
              <span className="muted num" style={{ fontSize: 12 }}>{data.year}</span>
            </div>
            <svg viewBox="0 0 640 170" role="img" aria-label={t('chart')} style={{ width: '100%', height: 'auto', display: 'block' }}>
              <g stroke="var(--border)" strokeWidth="1">
                <line x1="0" y1="140" x2="640" y2="140" />
                <line x1="0" y1="90" x2="640" y2="90" strokeDasharray="3 4" />
                <line x1="0" y1="40" x2="640" y2="40" strokeDasharray="3 4" />
              </g>
              {data.months.map((n, i) => {
                const h = (n / max) * 100;
                const on = data.anchor.slice(5, 7) === String(i + 1).padStart(2, '0');
                const x = i * 53.3 + 9;
                return (
                  <g key={i}>
                    <rect x={x} y={140 - h} width="35" height={Math.max(h, n ? 3 : 0)} rx="4" fill={on ? 'var(--accent)' : 'var(--accent-soft)'}>
                      <title>{`${months[i]} : ${n}`}</title>
                    </rect>
                    {on && n > 0 && (
                      <text x={x + 17.5} y={132 - h} textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--text)">{n}</text>
                    )}
                    <text x={x + 17.5} y="162" textAnchor="middle" fontSize="11" fill="var(--text-muted)">{months[i]}</text>
                  </g>
                );
              })}
            </svg>
          </section>
          <div className="money-grid">
            <section className="card" style={{ overflowX: 'auto' }}>
              <div className="card-h"><h2>{t('byDriver')}</h2></div>
              <table className="tbl num">
                <thead>
                  <tr>
                    <th>{t('driver')}</th>
                    <th className="r">{t('delivered')}</th>
                    <th className="r">{t('delivery')}</th>
                    <th className="r">{t('failure')}</th>
                  </tr>
                </thead>
                <tbody>
                  {data.drivers.map((d) => (
                    <tr key={d.name}>
                      <td><b>{d.name}</b></td>
                      <td className="r">{d.delivered}</td>
                      <td className="r">{pct(d.deliveryRate)}</td>
                      <td className="r" style={(d.failureRate ?? 0) > 0.08 ? { color: 'var(--danger-text)', fontWeight: 600 } : undefined}>{pct(d.failureRate)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
            <section className="card" style={{ overflowX: 'auto' }}>
              <div className="card-h" style={{ display: 'block' }}>
                <h2>{t('places')}</h2>
                <p className="muted" style={{ fontSize: 12 }}>{t('placesHelp')}</p>
              </div>
              <table className="tbl num">
                <thead>
                  <tr>
                    <th>{t('place')}</th>
                    <th className="r">{t('orders')}</th>
                    <th className="r">{t('failure')}</th>
                  </tr>
                </thead>
                <tbody>
                  {data.places.map((x) => (
                    <tr key={x.place}>
                      <td>{x.place}</td>
                      <td className="r">{x.n}</td>
                      <td className="r">{pct(x.failed / x.n)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </div>
          <section className="card" style={{ marginTop: 16 }}>
            <div className="card-h"><h2>{t('moneyOf')}</h2></div>
            <div className="num">
              {moneyRows.map(([k, v]) => (
                <div key={k} className="row">
                  <span className="grow">{k}</span>
                  <b style={{ fontWeight: 500 }}>{money(v)}</b>
                </div>
              ))}
              <div className="row">
                <b className="grow">{t('margin')}</b>
                <b style={{ color: 'var(--success-text)' }}>{money(c.margin)}</b>
              </div>
            </div>
          </section>
        </>
      )}
    </>
  );
}

function Kpi({ title, value, change }: { title: string; value: string; change: { text: string; up: boolean } | null }) {
  return (
    <div className="kpi2">
      <div className="t">{title}</div>
      <div className="v num">{value}</div>
      {change && <div className={`d ${change.up ? 'up' : 'down'}`}>{change.text}</div>}
    </div>
  );
}
