'use client';
import { formatMoney, nationalPhone } from '@koeda/core';
import { Alert02Icon, CallIcon, Cancel01Icon, PackageAddIcon, PackageIcon } from '@hugeicons/core-free-icons';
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
  const [tab, setTab] = useState<'open' | 'done' | 'all'>('open');
  const delivered = data.done.filter((x) => x.status === 'delivered').length;
  const failed = data.done.filter((x) => x.status === 'failed');
  const rows = tab === 'open' ? data.open : tab === 'done' ? data.done : [...data.open, ...data.done];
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
        <button type="button" role="tab" aria-selected={tab === 'all'} onClick={() => setTab('all')}>{t('orders.all')}</button>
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
  const router = useRouter();
  const [report, setReport] = useState(false);
  const o = data.order;
  const done = o.status === 'delivered' || o.status === 'failed';
  const step = (kind: string, actor: string) =>
    kind === 'created' ? t(actor === 'partner' ? 'detail.createdByYou' : 'detail.created') : kind === 'assigned' || kind === 'reassigned' ? t('detail.received') : t.has(`detail.k.${kind}` as never) ? t(`detail.k.${kind}` as never, { driver: o.driver ?? '' } as never) : kind;

  const close = () => router.push('/p');
  return (
    <>
      <div className="drawer-bg" onClick={close} />
      <aside className="drawer" role="dialog" aria-modal="true" aria-label={o.items} onKeyDown={(e) => e.key === 'Escape' && close()}>
        <div className="drawer-h">
          <div style={{ flex: 1 }}>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              <b style={{ fontSize: 18 }}>{o.items}</b>
              <StatusPill o={o} />
            </div>
            <div className="muted num" style={{ fontSize: 12, marginTop: 4 }}>{`${o.number} · ${o.place} · ${t('detail.customer', { phone: nationalPhone(o.customer) })}`}</div>
          </div>
          <Link className="ibtn" href="/p" aria-label={t('detail.close')}><HugeiconsIcon icon={Cancel01Icon} className="ico" /></Link>
        </div>
        <div className="drawer-b">
          <dl className="kv num">
            <dt>{t(done ? 'detail.collected' : 'orders.toCollect')}</dt>
            <dd>{f.money(o.status === 'failed' ? 0 : o.amount)}</dd>
            <dt>{t(done ? 'detail.fee' : 'detail.feeShort')}</dt>
            {done ? <dd>{f.money(-(o.fee ?? 0))}</dd> : <dd className="muted">{t('detail.feeLater')}</dd>}
            {done && (
              <>
                <dt>{t('detail.net')}</dt>
                <dd><b>{f.money(o.net ?? 0)}</b></dd>
              </>
            )}
            {o.driver && (
              <>
                <dt>{t('detail.driver')}</dt>
                <dd>{o.driver}</dd>
              </>
            )}
          </dl>
          {o.status === 'failed' && reason(o.reason) && <Banner tone="err">« {reason(o.reason)} »</Banner>}
          {data.dispute && <Banner tone={data.dispute.closedAt ? 'ok' : 'info'}>{data.dispute.response ?? t('report.pending')}</Banner>}
          <div className="tl asc num">
            {data.events.map((e, i) => (
              <div key={i} className={i === data.events.length - 1 ? 'c' : undefined}>
                <b>{step(e.kind, e.actor)}</b>
                <div className="when">{f.time(e.at)}</div>
              </div>
            ))}
          </div>
        </div>
        <div className="drawer-f">
          {agency.phone ? <a className="btn btn-secondary" style={{ flex: 1 }} href={`tel:${agency.phone}`}><HugeiconsIcon icon={CallIcon} className="ico" />{t('detail.callAgency')}</a> : null}
          {done && !data.dispute && <button type="button" className="btn btn-alert" style={{ flex: 1 }} onClick={() => setReport(true)}><HugeiconsIcon icon={Alert02Icon} className="ico" />{t('report.title')}</button>}
        </div>
      </aside>
      {report && <ReportDialog order={o} agency={agency.name} onClose={() => setReport(false)} />}
    </>
  );
}

function ReportDialog({ order, agency, onClose }: { order: PartnerOrder; agency: string; onClose: () => void }) {
  const t = useTranslations('partner.report');
  const tf = useTranslations();
  const locale = useLocale();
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
      <p className="muted num" style={{ fontSize: 13, margin: '4px 0 14px' }}>{[order.items, order.number, order.closedAt ? t(order.status === 'failed' ? 'failedOn' : 'deliveredOn', { date: new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long' }).format(new Date(order.closedAt)) }) : null].filter(Boolean).join(' · ')}</p>
      {error && <Banner tone="err">{error}</Banner>}
      <div className="field">
        <span className="lbl">{t('what')}</span>
        <div className="reasons" role="radiogroup" aria-label={t('what')} style={{ margin: 0 }}>
          {(['delivered', 'amount', 'fee', 'other'] as const).map((k) => (
            <button key={k} type="button" role="radio" aria-checked={reason === k} className={reason === k ? 'on3' : undefined} onClick={() => setReason(k)}>{t(`r.${k}`)}</button>
          ))}
        </div>
      </div>
      <div className="field" style={{ marginBottom: 0 }}>
        <label htmlFor="report-text">{t('explain')}</label>
        <textarea id="report-text" className="ta" style={{ minHeight: 76 }} maxLength={480} value={text} onChange={(e) => setText(e.target.value)} />
      </div>
    </Dialog>
  );
}

