'use client';
import { displayPhone } from '@koeda/core';
import { Download04Icon, PrinterIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import type { loadPartnerMoney, loadPartnerStock } from '@/lib/partner';
import { Banner } from '../form/fields';
import { downloadPdf } from '../money/pdf';
import { usePartnerFormat } from './orders';

type MoneyData = Awaited<ReturnType<typeof loadPartnerMoney>>;

/** Mon argent (P-06) et relevé passé (P-07) : mêmes calculs que le relevé de l'agence, en direct, filtrés par la RLS. */
export function PartnerMoney({ data, partner, tab }: { data: MoneyData; partner: string; tab: 'day' | 'past' | 'transfers' }) {
  const t = useTranslations('partner.money');
  const ts = useTranslations('statements');
  const f = usePartnerFormat(data);
  const s = data.selected;
  const day = f.date(`${data.day}T12:00:00Z`, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
  const sent = data.past.find((x) => x.day === data.day);

  function pdf() {
    if (!s) return;
    void downloadPdf({
      fileName: `${t('file')}-${data.day}.pdf`,
      title: partner.toUpperCase(),
      subtitle: sent ? t('docSubtitle', { number: sent.number, day }) : day,
      agency: data.agency,
      lines: [t('counts', { received: s.received, delivered: s.delivered, failed: s.failed })],
      table: { head: [t('n'), t('product'), t('place'), t('collected'), t('fees'), t('net')], body: data.lines.map((l) => [l.number, l.items === 'storage' ? ts('storageLine') : l.items, l.place, f.money(l.collected), f.money(l.fee), f.money(l.net)]), right: [3, 4, 5] },
      totals: [
        { label: t('totalCollected'), value: f.money(s.collected) },
        { label: t('fees'), value: f.money(-s.fees) },
        { label: s.balance < 0 ? t('youOwe') : t('toReceive'), value: f.money(Math.abs(s.balance)), strong: true, danger: s.balance < 0 },
      ],
      signature: { before: t('signatureBefore'), word: 'Koeda', url: data.siteUrl },
      date: new Date(`${data.day}T12:00:00Z`),
      id: `${data.day}-${sent?.number ?? 'live'}`,
    });
  }

  return (
    <>
      <div className="pgh">
        <div>
          <div className="crumb">{partner}</div>
          <h1>{t('title')}</h1>
          <p className="sub">{t('subtitle', { agency: data.agency })}</p>
        </div>
      </div>
      {s && s.balance < 0 && <Banner tone="warn">{t('negative', { amount: f.money(-s.balance), agency: data.agency })}</Banner>}
      <div className="kpis">
        <div className="kpi2" style={{ gridColumn: 'span 2' }}>
          <div className="t">{data.isToday ? t('toReceiveTonight') : t('statementOf', { day })}</div>
          <div className="v num">{f.money(Math.max(0, s?.balance ?? 0))}</div>
          <div className="d muted">{s ? t('counts', { received: s.received, delivered: s.delivered, failed: s.failed }) : t('nothing')}</div>
        </div>
        <div className="kpi2"><div className="t">{t('collected')}</div><div className="v num">{f.money(s?.collected ?? 0)}</div></div>
        <div className="kpi2"><div className="t">{t('fees')}</div><div className="v num">{f.money(-(s?.fees ?? 0))}</div></div>
      </div>
      <div className="tabs2">
        {(['day', 'past', 'transfers'] as const).map((k) => (
          <Link key={k} href={k === 'day' ? '/p/money' : `/p/money?tab=${k}`} aria-current={tab === k ? 'page' : undefined}>{t(`tabs.${k}`)}</Link>
        ))}
      </div>
      <div className="money-grid left3">
        <section className="card" style={{ overflowX: 'auto' }}>
          {tab === 'day' &&
            (data.lines.length ? (
              <>
                <table className="tbl num">
                  <thead>
                    <tr><th>{t('order')}</th><th className="r">{t('collected')}</th><th className="r">{t('fees')}</th><th className="r">{t('net')}</th></tr>
                  </thead>
                  <tbody>
                    {data.lines.map((l, i) => (
                      <tr key={i}>
                        <td><b>{l.items === 'storage' ? ts('storageLine') : l.items}</b><div className="muted" style={{ fontSize: 12 }}>{`${l.place} · ${t(`st.${l.status}` as never)}`}</div></td>
                        <td className="r">{f.money(l.collected)}</td>
                        <td className="r">{f.money(l.fee)}</td>
                        <td className="r"><b>{f.money(l.net)}</b></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div style={{ display: 'flex', gap: 8, padding: 12, flexWrap: 'wrap' }}>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={pdf}><HugeiconsIcon icon={Download04Icon} className="ico" />{t('pdf')}</button>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => window.print()}><HugeiconsIcon icon={PrinterIcon} className="ico" />{t('print')}</button>
                </div>
              </>
            ) : (
              <p className="muted" style={{ padding: 16 }}>{t('nothing')}</p>
            ))}
          {tab === 'past' &&
            (data.past.length ? (
              <table className="tbl num">
                <tbody>
                  {data.past.map((x) => (
                    <tr key={x.day}>
                      <td><Link className="link" href={`/p/money?day=${x.day}`}><b>{f.date(`${x.day}T12:00:00Z`, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })}</b></Link><div className="muted" style={{ fontSize: 12 }}>{t('number', { n: x.number })}</div></td>
                      <td className="r"><b>{f.money(x.net)}</b></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="muted" style={{ padding: 16 }}>{t('noPast')}</p>
            ))}
          {tab === 'transfers' &&
            (data.transfers.length ? (
              <table className="tbl num">
                <tbody>
                  {data.transfers.map((x) => (
                    <tr key={x.id}>
                      <td><b>{f.date(x.at, { weekday: 'long', day: 'numeric', month: 'short' })}</b><div className="muted" style={{ fontSize: 12 }}>{t(x.kind === 'payout' ? 'receipt' : 'paymentReceipt', { method: t.has(`methods.${x.method}` as never) ? t(`methods.${x.method}` as never) : x.method.replace(/_/g, ' '), n: x.receipt })}</div></td>
                      <td className="r"><b>{f.money(x.kind === 'payout' ? x.amount : -x.amount)}</b></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="muted" style={{ padding: 16 }}>{t('noTransfers')}</p>
            ))}
        </section>
        <section className="card card-b">
          <b>{t('payoutNumber')}</b>
          {data.payout ? (
            <p className="num" style={{ margin: '6px 0' }}>{`${data.payout.operator ?? data.payout.other ?? ''} · ${data.payout.holder}`}<br /><b>{displayPhone(data.payout.number)}</b></p>
          ) : (
            <p className="muted">{t('noPayout')}</p>
          )}
          <p className="muted" style={{ fontSize: 13 }}>{t('changePayout', { agency: data.agency })}</p>
        </section>
      </div>
    </>
  );
}

/** Mon stock et mes chiffres (P-08) : lecture seule, mêmes indicateurs que ceux de l'agence. */
export function PartnerStock({ data, partner, agency, stock }: { data: Awaited<ReturnType<typeof loadPartnerStock>>; partner: string; agency: string; stock: boolean }) {
  const t = useTranslations('partner.stock');
  const pct = (n: number, d: number) => (d ? Math.round((n / d) * 100) : null);
  const closed = (x: typeof data.cur) => x.delivered + x.failed + x.cancelled;
  const kpi = (label: string, now: number | null, before: number | null, goodUp: boolean, unit: '%' | '') => {
    const diff = now !== null && before !== null ? now - before : null;
    return (
      <div className="kpi2">
        <div className="t">{label}</div>
        <div className="v num">{now === null ? '—' : `${now}${unit === '%' ? ' %' : ''}`}</div>
        {diff !== null && (
          <div className={`d num ${diff === 0 ? 'muted' : (diff > 0) === goodUp ? 'up' : 'down'}`}>
            {diff === 0 ? t('stable') : `${diff > 0 ? '▲' : '▼'} ${unit === '%' ? t('points', { n: Math.abs(diff) }) : `${before ? Math.round((Math.abs(diff) / before) * 100) : 100} %`}`}
          </div>
        )}
      </div>
    );
  };
  return (
    <>
      <div className="pgh">
        <div>
          <div className="crumb">{partner}</div>
          <h1>{t('title')}</h1>
        </div>
        <div className="seg2" role="group" aria-label={t('title')}>
          {(['week', 'month', 'year'] as const).map((p) => (
            <Link key={p} href={`/p/stock?period=${p}`} style={{ padding: '6px 14px', borderRadius: 9, fontSize: 13, ...(data.period === p ? { background: 'var(--surface)', fontWeight: 500 } : { color: 'var(--text-secondary)' }) }}>{t(`periods.${p}`)}</Link>
          ))}
        </div>
      </div>
      <div className="kpis">
        {kpi(t('sent'), data.cur.sent, data.prev.sent, true, '')}
        {kpi(t('deliveryRate'), pct(data.cur.delivered, closed(data.cur)), pct(data.prev.delivered, closed(data.prev)), true, '%')}
        {kpi(t('failureRate'), pct(data.cur.failed, closed(data.cur)), pct(data.prev.failed, closed(data.prev)), false, '%')}
        {kpi(t('cancelRate'), pct(data.cur.cancelled, closed(data.cur)), pct(data.prev.cancelled, closed(data.prev)), false, '%')}
      </div>
      {!stock ? (
        <Banner tone="info">{t('notManaged', { agency })}</Banner>
      ) : (
        <div className="money-grid left3">
          <section className="card" style={{ overflowX: 'auto' }}>
            <div className="card-h"><h2>{t('myStock', { agency })}</h2></div>
            <table className="tbl num">
              <thead>
                <tr><th>{t('product')}</th><th className="r">{t('depot')}</th><th className="r">{t('drivers')}</th><th className="r">{t('total')}</th></tr>
              </thead>
              <tbody>
                {data.products.map((p) => (
                  <tr key={p.id}>
                    <td><b>{[p.name, p.variant].filter(Boolean).join(' · ')}</b> {p.state !== 'ok' && <span className="st warn" style={{ marginLeft: 6 }}>{t('low')}</span>}</td>
                    <td className="r">{p.depot}</td>
                    <td className="r">{p.withDrivers}</td>
                    <td className="r"><b>{p.depot + p.withDrivers}</b></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
          <section className="card card-b">
            <b>{t('receipts')}</b>
            {data.receipts.length ? (
              data.receipts.map((r) => (
                <div key={r.id} className="sumrow num" style={{ borderTop: '1px solid var(--border)', padding: '8px 0' }}>
                  <span>{t('receiptLine', { n: r.number, items: r.items, by: r.by ?? '—' })}</span>
                </div>
              ))
            ) : (
              <p className="muted">{t('noReceipts')}</p>
            )}
          </section>
        </div>
      )}
    </>
  );
}
