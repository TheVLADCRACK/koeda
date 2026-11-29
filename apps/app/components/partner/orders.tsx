'use client';
import { formatMoney } from '@koeda/core';
import { PackageAddIcon, PackageIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { loadPartnerOrder, loadPartnerOrders, PartnerOrder } from '@/lib/partner';
import { Dialog } from '../form/dialog';
import { Banner } from '../form/fields';
import { api } from '../team/api';

type Money = { currency: string; decimals: number; timezone: string };
export const usePartnerFormat = (m: Money) => {
  const locale = useLocale();
  return {
    money: (n: number) => formatMoney(n, m.currency, m.decimals, locale),
    time: (iso: string) => new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit', timeZone: m.timezone }).format(new Date(iso)),
    date: (iso: string, o: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long' }) => new Intl.DateTimeFormat(locale, { ...o, timeZone: m.timezone }).format(new Date(iso)),
  };
};

/** Statut vu par le partenaire, avec le prénom du livreur. */
export function StatusPill({ o }: { o: Pick<PartnerOrder, 'status' | 'driver'> }) {
  const t = useTranslations('partner.status');
  const tone = { pending: 'warn', in_progress: 'info', delivered: 'ok', failed: 'err' }[o.status] ?? '';
  return <span className={`st ${tone}`}>{o.status === 'in_progress' && o.driver ? t('running', { driver: o.driver }) : t(o.status)}</span>;
}

/** Motif tel que saisi (texte libre) ou motif par défaut traduit. */
export function useReason() {
  const t = useTranslations('reasons.defaults');
  return (r: string | null) => (r?.startsWith('key:') ? (t.has(r.slice(4) as never) ? t(r.slice(4) as never) : null) : r);
}

/** Mes commandes (P-03) : en cours, terminées aujourd'hui, échecs du jour avec leur motif. */
export function PartnerOrders({ data, partner, agency }: { data: Awaited<ReturnType<typeof loadPartnerOrders>>; partner: string; agency: string }) {
  const t = useTranslations('partner');
  const f = usePartnerFormat(data);
  const reason = useReason();
  const [tab, setTab] = useState<'open' | 'done'>('open');
  const delivered = data.done.filter((x) => x.status === 'delivered').length;
  const failed = data.done.filter((x) => x.status === 'failed');
  const rows = tab === 'open' ? data.open : data.done;
  const diff = delivered - data.lastWeek;
  const today = f.date(new Date().toISOString());

  return (
    <>
      <div className="pgh">
        <div>
          <div className="crumb">{partner}</div>
          <h1>{t('orders.title')}</h1>
          <p className="sub">{t('orders.subtitle', { date: today })}</p>
        </div>
        <Link className="btn btn-primary btn-sm" href="/p/orders/new">
          <HugeiconsIcon icon={PackageAddIcon} className="ico" />
          {t('newOrder')}
        </Link>
      </div>
      <div className="kpis">
        <div className="kpi2"><div className="t">{t('orders.open')}</div><div className="v num">{data.open.length}</div><div className="d muted">{t('orders.waiting', { n: data.waiting })}</div></div>
        <div className="kpi2">
          <div className="t">{t('orders.delivered')}</div>
          <div className="v num">{delivered}</div>
          {diff !== 0 && <div className={`d num ${diff > 0 ? 'up' : 'down'}`}>{t('orders.vsLastWeek', { sign: diff > 0 ? '▲' : '▼', n: Math.abs(diff), day: f.date(new Date().toISOString(), { weekday: 'long' }) })}</div>}
        </div>
        <div className="kpi2"><div className="t">{t('orders.failed')}</div><div className="v num">{failed.length}</div><div className="d muted">{t('orders.failedHelp')}</div></div>
        <div className="kpi2"><div className="t">{t('orders.toReceive')}</div><div className="v num">{f.money(Math.max(0, data.balance))}</div><div className="d muted">{t('orders.live')}</div></div>
      </div>
      <div className="tabs2" role="tablist">
        {(['open', 'done'] as const).map((k) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>
            {t(k === 'open' ? 'orders.open' : 'orders.doneToday')} <span className="cnt">{(k === 'open' ? data.open : data.done).length}</span>
          </button>
        ))}
      </div>
      {rows.length ? (
        <div className="card" style={{ overflowX: 'auto' }}>
          <table className="tbl num">
            <thead>
              <tr>
                <th>{t('orders.order')}</th>
                <th className="hm">{t('orders.place')}</th>
                <th className="r">{t('orders.toCollect')}</th>
                <th>{t('orders.status')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((o) => (
                <tr key={o.id}>
                  <td>
                    <Link href={`/p/orders/${o.id}`}><b>{o.items}</b></Link>
                    <div className="muted" style={{ fontSize: 12 }}>{`${o.number} · ${o.fromPartner ? t('orders.sentByYou', { time: f.time(o.at) }) : f.time(o.at)}`}</div>
                  </td>
                  <td className="hm">{o.place}</td>
                  <td className="r">{f.money(o.amount)}</td>
                  <td><StatusPill o={o} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="card card-b" style={{ textAlign: 'center', padding: 32 }}>
          <HugeiconsIcon icon={PackageIcon} className="ico" style={{ width: 28, height: 28, color: 'var(--text-muted)', margin: '0 auto' }} />
          <b style={{ display: 'block', marginTop: 8 }}>{t('orders.empty')}</b>
          <span className="muted" style={{ fontSize: 13 }}>{t('orders.emptyHelp', { agency })}</span>
        </div>
      )}
      {failed.length > 0 && (
        <div className="card" style={{ marginTop: 16, overflowX: 'auto' }}>
          <div style={{ padding: '14px 16px' }}><b>{t('orders.failures')}</b></div>
          <table className="tbl">
            <tbody>
              {failed.map((o) => (
                <tr key={o.id}>
                  <td>
                    <Link href={`/p/orders/${o.id}`}><b>{o.items}</b></Link>
                    <div className="muted num" style={{ fontSize: 12 }}>{`${o.number} · ${o.place} · ${o.closedAt ? f.time(o.closedAt) : ''}`}</div>
                  </td>
                  <td>
                    <StatusPill o={o} />
                    {reason(o.reason) && <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>« {reason(o.reason)} »</div>}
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

/** Détail d'une commande (P-05) : historique des statuts, frais seulement une fois terminée ; « Signaler un problème » (P-09). */
export function PartnerOrderView({ data, agency }: { data: NonNullable<Awaited<ReturnType<typeof loadPartnerOrder>>>; agency: { name: string; phone: string | null } }) {
  const t = useTranslations('partner');
  const f = usePartnerFormat(data);
  const reason = useReason();
  const [report, setReport] = useState(false);
  const o = data.order;
  const done = o.status === 'delivered' || o.status === 'failed';
  const step = (kind: string, actor: string) =>
    kind === 'created' ? t(actor === 'partner' ? 'detail.createdByYou' : 'detail.created') : kind === 'assigned' || kind === 'reassigned' ? t('detail.received') : t.has(`detail.k.${kind}` as never) ? t(`detail.k.${kind}` as never, { driver: o.driver ?? '' } as never) : kind;

  return (
    <>
      <div className="pgh">
        <div>
          <div className="crumb"><Link className="link" href="/p">{t('orders.title')}</Link></div>
          <h1 style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>{o.items} <StatusPill o={o} /></h1>
          <p className="sub num">{`${o.number} · ${o.place}`}</p>
        </div>
      </div>
      <div className="money-grid">
        <section className="card card-b num">
          <div className="sumrow"><span className="muted">{t(done ? 'detail.collected' : 'orders.toCollect')}</span><b>{f.money(o.status === 'failed' ? 0 : o.amount)}</b></div>
          {done ? (
            <>
              <div className="sumrow"><span className="muted">{t('detail.fee')}</span><b>{f.money(-(o.fee ?? 0))}</b></div>
              <div className="sumrow"><span>{t('detail.net')}</span><b>{f.money(o.net ?? 0)}</b></div>
            </>
          ) : (
            <div className="sumrow"><span className="muted">{t('detail.fee')}</span><span className="muted">{t('detail.feeLater')}</span></div>
          )}
          {o.driver && <div className="sumrow"><span className="muted">{t('detail.driver')}</span><b>{o.driver}</b></div>}
          {o.status === 'failed' && reason(o.reason) && <Banner tone="err">« {reason(o.reason)} »</Banner>}
          {data.dispute && <Banner tone={data.dispute.closedAt ? 'ok' : 'info'}>{data.dispute.response ?? t('report.pending')}</Banner>}
        </section>
        <section className="card card-b">
          <div className="tl">
            {[...data.events].reverse().map((e, i) => (
              <div key={i}>
                <b>{step(e.kind, e.actor)}</b>
                <div className="when num">{f.time(e.at)}</div>
              </div>
            ))}
          </div>
        </section>
      </div>
      <div style={{ display: 'flex', gap: 8, marginTop: 16, flexWrap: 'wrap' }}>
        {agency.phone && <a className="btn btn-secondary" href={`tel:${agency.phone}`}>{t('detail.callAgency')}</a>}
        {done && !data.dispute && <button type="button" className="btn btn-secondary" onClick={() => setReport(true)}>{t('report.title')}</button>}
      </div>
      {report && <ReportDialog order={o} agency={agency.name} onClose={() => setReport(false)} />}
    </>
  );
}

function ReportDialog({ order, agency, onClose }: { order: PartnerOrder; agency: string; onClose: () => void }) {
  const t = useTranslations('partner.report');
  const tf = useTranslations();
  const router = useRouter();
  const [reason, setReason] = useState<'delivered' | 'amount' | 'fee' | 'other'>(order.status === 'failed' ? 'delivered' : 'amount');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function send() {
    if (text.trim().length < 3) return setError(t('textRequired'));
    setBusy(true);
    const r = await api('/api/p/disputes', 'POST', { orderId: order.id, reason, text });
    setBusy(false);
    if (!r.ok) return setError(tf('errors.generic'));
    router.refresh();
    onClose();
  }
  return (
    <Dialog
      open
      onClose={onClose}
      title={t('title')}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>{t('cancel')}</button>
          <button type="button" className="btn btn-primary" disabled={busy} onClick={send}>{t('send', { agency })}</button>
        </>
      }
    >
      <p className="muted num" style={{ marginTop: 0 }}>{`${order.items} · ${order.number}`}</p>
      {error && <Banner tone="err">{error}</Banner>}
      <div className="lbl" style={{ marginBottom: 8 }}>{t('what')}</div>
      <div style={{ display: 'grid', gap: 8, marginBottom: 12 }}>
        {(['delivered', 'amount', 'fee', 'other'] as const).map((k) => (
          <label key={k} className="choice">
            <input type="radio" name="reason" checked={reason === k} onChange={() => setReason(k)} />
            {t(`r.${k}`)}
          </label>
        ))}
      </div>
      <div className="field">
        <label htmlFor="report-text">{t('explain')}</label>
        <textarea id="report-text" className="ta" maxLength={480} value={text} onChange={(e) => setText(e.target.value)} />
      </div>
    </Dialog>
  );
}

