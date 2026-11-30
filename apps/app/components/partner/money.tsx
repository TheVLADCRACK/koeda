'use client';
import { Alert02Icon, Download04Icon, PrinterIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { useState } from 'react';
import type { loadPartnerMoney, loadPartnerStock } from '@/lib/partner';
import { Banner } from '../form/fields';
import { downloadPdf } from '../money/pdf';
import { usePartnerFormat } from './orders';
import { PayoutNumber } from '../money/operator';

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

  if (!data.isToday && sent && s) return <PastStatement data={data} partner={partner} day={day} number={sent.number} pdf={pdf} />;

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
      <div className="money-grid left3">
      <div>
      <section className="card card-b num" style={{ marginBottom: 14 }}>
        <div className="cap">{data.isToday ? t('toReceiveTonight') : t('statementOf', { day })}</div>
        <div className="bigamt" style={{ marginTop: 4, color: s && s.balance < 0 ? 'var(--danger-text)' : undefined }}>{f.money(Math.abs(s?.balance ?? 0))}</div>
        <div className="muted" style={{ fontSize: 12, marginBottom: 12 }}>{s ? t('counts', { received: s.received, delivered: s.delivered, failed: s.failed }) : t('nothing')}</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, borderTop: '1px solid var(--border)', paddingTop: 10 }}>
          <div><div className="muted" style={{ fontSize: 12 }}>{t('collected')}</div><b>{f.money(s?.collected ?? 0)}</b></div>
          <div><div className="muted" style={{ fontSize: 12 }}>{t('fees')}</div><b>{f.money(-(s?.fees ?? 0))}</b></div>
          <div><div className="muted" style={{ fontSize: 12 }}>{t('paidOut')}</div><b>{f.money(data.transfers.filter((x) => x.kind === 'payout' && x.at.slice(0, 10) === data.day).reduce((a, x) => a + x.amount, 0))}</b></div>
        </div>
      </section>
      <div className="tabs2">
        {(['day', 'past', 'transfers'] as const).map((k) => (
          <Link key={k} href={k === 'day' ? '/p/money' : `/p/money?tab=${k}`} aria-current={tab === k ? 'page' : undefined}>{t(`tabs.${k}`)}</Link>
        ))}
      </div>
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
      </div>
        <div className="stack-16">
          <section className="sec" style={{ marginBottom: 0 }}>
            <h3>{t('payoutNumber')}</h3>
            {data.payout ? (
              <PayoutNumber code={data.payout.code ?? ''} operator={data.payout.operator ?? data.payout.other ?? ''} number={data.payout.number} holder={data.payout.holder} copyLabel={t('copy')} />
            ) : (
              <p className="muted">{t('noPayout')}</p>
            )}
            <p className="muted" style={{ fontSize: 12, margin: '8px 0 0' }}>{t('changePayout', { agency: data.agency })}</p>
          </section>
          {data.transfers.some((x) => x.kind === 'payout') && (
            <section className="sec num" style={{ marginBottom: 0 }}>
              <h3>{t('lastPayouts')}</h3>
              {data.transfers.filter((x) => x.kind === 'payout').slice(0, 3).map((x) => (
                <div key={x.id} className="rowx">
                  <div className="grow"><b style={{ fontSize: 14 }}>{f.date(x.at, { weekday: 'long', day: 'numeric', month: 'short' })}</b><div className="muted">{t('receipt', { method: t.has(`methods.${x.method}` as never) ? t(`methods.${x.method}` as never) : x.method.replace(/_/g, ' '), n: x.receipt })}</div></div>
                  <b>{f.money(x.amount)}</b>
                </div>
              ))}
            </section>
          )}
        </div>
      </div>
    </>
  );
}

/** Relevé passé (P-07) : aperçu du document (même modèle que le PDF), Télécharger, Imprimer, Signaler une ligne. */
function PastStatement({ data, partner, day, number, pdf }: { data: MoneyData; partner: string; day: string; number: number; pdf: () => void }) {
  const t = useTranslations('partner.money');
  const ts = useTranslations('statements');
  const f = usePartnerFormat(data);
  const [pick, setPick] = useState(false);
  const s = data.selected!;
  const paid = data.transfers.find((x) => x.kind === 'payout' && x.at.slice(0, 10) === data.day);
  const n = (v: number) => f.money(v).replace(/[^\d]*$/, ''); // montant sans devise, comme la maquette
  return (
    <>
      <div className="pgh">
        <div>
          <div className="crumb"><Link className="link" href="/p/money">{t('title')}</Link> / <Link className="link" href="/p/money?tab=past">{t('tabs.past')}</Link></div>
          <h1>{t('statementOf', { day })}</h1>
          {paid && <div className="sub">{t('paidOn', { date: f.date(paid.at, { day: 'numeric', month: 'long' }), time: f.time(paid.at), method: t.has(`methods.${paid.method}` as never) ? t(`methods.${paid.method}` as never) : paid.method.replace(/_/g, ' ') })}</div>}
        </div>
      </div>
      <div style={{ maxWidth: 620 }}>
        {pick && <Banner tone="info">{t('pickLine')}</Banner>}
        <div className="doc num">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <div style={{ fontSize: 15, fontWeight: 700 }}>{partner.toUpperCase()}</div>
              <div style={{ color: '#4E505C' }}>{t('docSubtitle', { number, day: f.date(`${data.day}T12:00:00Z`, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) })}</div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <span className="ag-logo" style={{ display: 'inline-grid', width: 30, height: 30 }}>{data.agency.split(/\s+/).map((w) => w[0]).join('').slice(0, 3).toUpperCase()}</span>
              <div style={{ fontSize: 11, color: '#8A90A0', marginTop: 2 }}>{data.agency}</div>
            </div>
          </div>
          <div style={{ margin: '12px 0', color: '#4E505C' }}>{t('counts', { received: s.received, delivered: s.delivered, failed: s.failed })}</div>
          <table>
            <thead>
              <tr><th>{t('n')}</th><th>{t('product')}</th><th className="hm">{t('place')}</th><th className="r">{t('collected')}</th><th className="r">{t('fees')}</th><th className="r">{t('net')}</th></tr>
            </thead>
            <tbody>
              {data.lines.map((l, i) => (
                <tr key={i}>
                  <td>{pick && l.id ? <Link className="link" href={`/p/orders/${l.id}`}>{l.number}</Link> : l.number}</td>
                  <td>{l.items === 'storage' ? ts('storageLine') : l.items}</td>
                  <td className="hm">{l.place}</td>
                  <td className="r">{n(l.collected)}</td>
                  <td className="r">{n(l.fee)}</td>
                  <td className="r">{n(l.net)}</td>
                </tr>
              ))}
              <tr className="tot"><td colSpan={5}>{t('totalCollected')}</td><td className="r">{n(s.collected)}</td></tr>
              <tr className="tot"><td colSpan={5}>{t('fees')}</td><td className="r">{n(-s.fees)}</td></tr>
              <tr className="tot"><td colSpan={5} style={{ fontSize: 14 }}>{(s.balance < 0 ? t('youOwe') : t('reversed')).toUpperCase()}</td><td className="r" style={{ fontSize: 14 }}>{f.money(Math.abs(s.balance))}</td></tr>
            </tbody>
          </table>
          <div className="foot">
            <span>{t('signatureBefore')} {data.siteUrl ? <a className="klink" href={data.siteUrl}>Koeda</a> : 'Koeda'}</span>
            <span>{t('page')}</span>
          </div>
        </div>
        <div className="docacts">
          <button type="button" className="btn btn-primary" onClick={pdf}><HugeiconsIcon icon={Download04Icon} className="ico" />{t('pdfFull')}</button>
          <button type="button" className="btn btn-secondary" onClick={() => window.print()}><HugeiconsIcon icon={PrinterIcon} className="ico" />{t('print')}</button>
          <button type="button" className="btn btn-alert" aria-pressed={pick} onClick={() => setPick(!pick)}><HugeiconsIcon icon={Alert02Icon} className="ico" />{t('reportLine')}</button>
        </div>
      </div>
    </>
  );
}

/** Mon stock et mes chiffres (P-08) : lecture seule, mêmes indicateurs que ceux de l'agence. */
export function PartnerStock({ data, partner, agency, stock, siteUrl }: { data: Awaited<ReturnType<typeof loadPartnerStock>>; partner: string; agency: string; stock: boolean; siteUrl: string | null }) {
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
  const locale = useLocale();
  const d = (iso: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, { ...o, timeZone: 'UTC' }).format(new Date(`${iso}T12:00:00Z`));
  const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
  const sub =
    data.period === 'month'
      ? t('subMonth', { now: cap(d(data.range.from, { month: 'long', year: 'numeric' })), prev: d(data.range.prevFrom, { month: 'long' }) })
      : data.period === 'year'
        ? t('subYear', { now: data.range.from.slice(0, 4), prev: data.range.prevFrom.slice(0, 4) })
        : t('subWeek', { now: d(data.range.from, { day: 'numeric', month: 'short' }) });
  const receiptPdf = (r: (typeof data.receipts)[number]) =>
    void downloadPdf({
      fileName: `${t('receiptFile')}-${r.number}.pdf`,
      title: partner.toUpperCase(),
      subtitle: t('receiptTitle', { n: r.number, date: d(r.at.slice(0, 10), { day: 'numeric', month: 'long', year: 'numeric' }) }),
      agency,
      lines: [t('receivedBy', { by: r.by ?? '—' })],
      table: { head: [t('product'), t('qty')], body: r.lines.map((l) => [l.name, String(l.qty)]), right: [1] },
      totals: [{ label: t('total'), value: String(r.items), strong: true }],
      signature: { before: t('signatureBefore'), word: 'Koeda', url: siteUrl },
      date: new Date(r.at),
      id: `receipt-${r.number}`,
    });
  return (
    <>
      <div className="pgh">
        <div>
          <div className="crumb">{partner}</div>
          <h1>{t('title')}</h1>
          <div className="sub">{sub}</div>
        </div>
        <div className="acts">
          <span className="seg2" role="group" aria-label={t('title')}>
            {(['week', 'month', 'year'] as const).map((p) => (
              <Link key={p} href={`/p/stock?period=${p}`} className={data.period === p ? 'on2' : undefined} aria-current={data.period === p ? 'page' : undefined}>{t(`periods.${p}`)}</Link>
            ))}
          </span>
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
        <div className="lgrid">
          <div className="card" style={{ overflowX: 'auto' }}>
            <div style={{ padding: '14px 16px' }}><b>{t('myStock', { agency })}</b></div>
            <table className="tbl num">
              <thead>
                <tr><th>{t('product')}</th><th className="r">{t('depot')}</th><th className="r hm">{t('drivers')}</th><th className="r">{t('total')}</th></tr>
              </thead>
              <tbody>
                {data.products.map((p) => (
                  <tr key={p.id}>
                    <td>{[p.name, p.variant].filter(Boolean).join(' · ')}{p.state !== 'ok' && <div><span className="st aff">{t('low')}</span></div>}</td>
                    <td className="r">{p.depot}</td>
                    <td className="r hm">{p.withDrivers}</td>
                    <td className="r"><b>{p.depot + p.withDrivers}</b></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="sec">
            <h3>{t('receipts')}</h3>
            {data.receipts.length ? (
              data.receipts.map((r, i) => (
                <div key={r.id} className="rowx num" style={i === data.receipts.length - 1 ? { paddingBottom: 0 } : undefined}>
                  <div className="grow">
                    {t('receiptHead', { n: r.number, date: d(r.at.slice(0, 10), { day: 'numeric', month: 'short' }) })}
                    <div className="muted" style={{ fontSize: 12 }}>{t('receiptSub', { items: r.items, by: r.by ?? '—' })}</div>
                  </div>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => receiptPdf(r)}><HugeiconsIcon icon={Download04Icon} className="ico" />PDF</button>
                </div>
              ))
            ) : (
              <p className="muted" style={{ margin: 0 }}>{t('noReceipts')}</p>
            )}
          </div>
        </div>
      )}
    </>
  );
}
