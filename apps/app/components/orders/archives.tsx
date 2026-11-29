'use client';
import { formatMoney } from '@koeda/core';
import { Download04Icon, Search01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useLocale, useTranslations } from 'next-intl';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { ArchiveFilters, ArchivesData } from '@/lib/archives-data';
import type { PipelineOrder } from '@/lib/pipeline-data';
import { Banner } from '../form/fields';
import { api } from '../team/api';
import { ActionDialog, type DialogKind } from './action-dialogs';
import { OrderDrawer } from './order-drawer';
import { orderText, type Perms } from './pipeline';

const collected = (o: PipelineOrder) => (o.status === 'delivered' ? o.amount : 0);
const billed = (o: PipelineOrder) => (o.status === 'cancelled' ? 0 : o.fee);

/**
 * Archives (A-18). Les filtres vivent dans l'adresse : le serveur cherche et pagine ;
 * l'export CSV est produit dans le navigateur à partir des lignes affichées, jamais stocké.
 */
export function Archives({ data, filters, perms }: { data: ArchivesData; filters: ArchiveFilters; perms: Perms }) {
  const t = useTranslations('archives');
  const tp = useTranslations('pipeline');
  const tf = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const path = usePathname();
  const [q, setQ] = useState(filters.q);
  const [detail, setDetail] = useState<string | null>(null);
  const [dialog, setDialog] = useState<{ kind: DialogKind; order: PipelineOrder } | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const money = (n: number) => formatMoney(n, data.currency, data.decimals, locale);

  function go(patch: Partial<Record<keyof ArchiveFilters, string>>) {
    const next = new URLSearchParams();
    const merged = { ...filters, n: '', ...patch };
    for (const [k, v] of Object.entries(merged)) if (v && !(k === 'days' && v === '7')) next.set(k, String(v));
    router.replace(next.size ? `${path}?${next}` : path, { scroll: false });
  }

  // Recherche en base : on attend une courte pause dans la frappe.
  useEffect(() => {
    if (q === filters.q) return;
    const id = setTimeout(() => go({ q }), 350);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- seule la frappe relance la recherche
  }, [q]);

  async function run(body: Record<string, unknown>) {
    if (busy) return false;
    setBusy(true);
    const r = await api('/api/orders/actions', 'POST', body);
    setBusy(false);
    if (r.ok) {
      router.refresh();
      return true;
    }
    setNotice({ tone: 'err', text: r.code === 'network' ? tf('errors.network') : r.code === 'forbidden' ? tp('errors.forbidden') : tp('errors.transition') });
    router.refresh();
    return false;
  }

  async function copy(o: PipelineOrder) {
    try {
      await navigator.clipboard.writeText(orderText(o, money, tp as never));
      setNotice({ tone: 'ok', text: tp('actions.copied') });
    } catch (error) {
      console.error('Copie impossible', error);
      setNotice({ tone: 'err', text: tf('errors.generic') });
    }
  }

  const dayOf = (iso: string) => new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long', timeZone: data.timezone }).format(new Date(iso));
  const groups: [string, PipelineOrder[]][] = [];
  for (const o of data.orders) {
    const key = dayOf(o.closedAt!);
    const g = groups.at(-1);
    if (g && g[0] === key) g[1].push(o);
    else groups.push([key, [o]]);
  }
  const reasonOf = (o: PipelineOrder) =>
    o.closeReason ? [o.closeReason.label ?? (o.closeReason.key ? tf(`reasons.defaults.${o.closeReason.key}` as never) : null), o.closeReason.text].filter(Boolean).join(' · ') : '';

  function exportCsv() {
    const major = (n: number) => String(n / 10 ** data.decimals);
    // Une cellule qui commence par = + - @ serait exécutée comme formule par le tableur : on la neutralise.
    const cell = (v: string) => `"${(/^[=+\-@\t\r]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"`;
    const stamp = (iso: string) => new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'short', timeZone: data.timezone }).format(new Date(iso));
    const head = (['number', 'closedAt', 'partner', 'products', 'place', 'phone', 'driver', 'type', 'status', 'reason', 'collected', 'fee'] as const).map((k) => t(`csv.${k}`));
    const rows = data.orders.map((o) => [
      o.number,
      stamp(o.closedAt!),
      o.partner,
      o.items.map((it) => `${it.label} × ${it.quantity}`).join(', '),
      o.place,
      o.phone,
      o.driver ?? '',
      tf(`orders.types.${o.type}`),
      tp(`badges.${o.status}`),
      reasonOf(o),
      major(collected(o)),
      major(billed(o)),
    ]);
    // Point-virgule et BOM : le fichier s'ouvre directement dans Excel en français.
    const csv = [head, ...rows].map((r) => r.map(cell).join(';')).concat(['', cell(t('signature'))]).join('\r\n');
    const url = URL.createObjectURL(new Blob(['﻿', csv], { type: 'text/csv;charset=utf-8' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: `${t('file')}-${new Date().toISOString().slice(0, 10)}.csv` });
    a.click();
    URL.revokeObjectURL(url);
  }

  const detailOrder = data.orders.find((o) => o.id === detail);
  const searching = filters.q || filters.partner || filters.driver || filters.status || filters.type;

  return (
    <>
      <div className="pgh">
        <div>
          <h1>{t('title')}</h1>
          <p className="sub">{t('subtitle')}</p>
        </div>
        <button type="button" className="btn btn-secondary btn-sm" disabled={!data.orders.length} onClick={exportCsv}>
          <HugeiconsIcon icon={Download04Icon} className="ico" />
          {t('export')}
        </button>
      </div>
      {notice && (
        <div style={{ marginBottom: 12 }}>
          <Banner tone={notice.tone} onClose={() => setNotice(null)}>{notice.text}</Banner>
        </div>
      )}
      <div className="toolbar">
        <div className="input srch">
          <HugeiconsIcon icon={Search01Icon} className="ico" style={{ color: 'var(--text-muted)' }} />
          <input type="search" aria-label={t('search')} placeholder={t('search')} value={q} maxLength={80} onChange={(e) => setQ(e.target.value)} />
        </div>
        <Pick label={t('days.7')} value={filters.days} onChange={(v) => go({ days: v })} options={(['7', '30', '90'] as const).map((d) => [d, t(`days.${d}`)])} noEmpty />
        <Pick label={tp('allPartners')} value={filters.partner} onChange={(v) => go({ partner: v })} options={data.partners} />
        <Pick label={tp('allDrivers')} value={filters.driver} onChange={(v) => go({ driver: v })} options={data.driverOptions} />
        <Pick label={t('allStatuses')} value={filters.status} onChange={(v) => go({ status: v })} options={(['delivered', 'failed', 'cancelled'] as const).map((s) => [s, tp(`badges.${s}`)])} />
        <Pick label={tp('allTypes')} value={filters.type} onChange={(v) => go({ type: v })} options={(['delivery', 'shipment', 'return'] as const).map((k) => [k, tf(`orders.types.${k}`)])} />
      </div>

      {data.orders.length ? (
        <div className="card" style={{ overflowX: 'auto' }}>
          <table className="tbl">
            <thead>
              <tr>
                <th>{t('columns.number')}</th>
                <th>{t('columns.partner')}</th>
                <th className="hm">{t('columns.place')}</th>
                <th className="hm">{t('columns.driver')}</th>
                <th>{t('columns.status')}</th>
                <th className="r">{t('columns.collected')}</th>
                <th className="r hm">{t('columns.fee')}</th>
              </tr>
            </thead>
            {groups.map(([day, list]) => (
              <tbody key={day}>
                <tr>
                  <td colSpan={7} style={{ background: 'var(--bg-subtle)', padding: '8px 14px', fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                    {t('day', { date: day, count: list.length })}
                  </td>
                </tr>
                {list.map((o) => (
                  <tr key={o.id} tabIndex={0} style={{ cursor: 'pointer' }} onClick={() => setDetail(o.id)} onKeyDown={(e) => e.key === 'Enter' && setDetail(o.id)}>
                    <td className="num">{o.number}</td>
                    <td>
                      <b>{o.partner}</b> · {o.items.map((it) => `${it.label} × ${it.quantity}`).join(', ')}
                    </td>
                    <td className="hm">{o.place}</td>
                    <td className="hm">{o.driver ?? '—'}</td>
                    <td>
                      <span style={{ display: 'inline-flex', gap: 4, flexWrap: 'wrap' }}>
                        <span className={`bdg ${{ delivered: 'ok', failed: 'ko', cancelled: 'can' }[o.status as 'delivered']}`}>{tp(`badges.${o.status}`)}</span>
                        {o.rescheduledText && <span className="bdg rep">{tp('badges.postponed')}</span>}
                        {o.type !== 'delivery' && <span className={`bdg ${o.type === 'shipment' ? 'exp' : 'ret'}`}>{tp(`badges.${o.type}`)}</span>}
                      </span>
                    </td>
                    <td className="r num">{money(collected(o))}</td>
                    <td className="r num hm">{money(billed(o))}</td>
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
          {data.hasMore && (
            <div style={{ padding: 12, textAlign: 'center' }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => go({ n: String(filters.n + 200) })}>
                {t('more')}
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="card card-b" style={{ textAlign: 'center', padding: 32 }}>
          <b>{searching ? t('noResult') : t('empty')}</b>
          <p className="muted">{searching ? t('noResultHelp') : t('emptyHelp')}</p>
        </div>
      )}

      {detailOrder && (
        <OrderDrawer
          order={detailOrder}
          data={data}
          money={money}
          perms={perms}
          busy={busy}
          onClose={() => setDetail(null)}
          onAction={(kind) => (kind === 'copy' ? void copy(detailOrder) : kind !== 'history' && kind !== 'launch' && setDialog({ kind, order: detailOrder }))}
        />
      )}
      {dialog && <ActionDialog kind={dialog.kind} order={dialog.order} data={data} money={money} perms={perms} inProgressOf={() => 0} busy={busy} run={run} onClose={() => setDialog(null)} />}
    </>
  );
}

function Pick({ label, value, onChange, options, noEmpty }: { label: string; value: string; onChange: (v: string) => void; options: [string, string][]; noEmpty?: boolean }) {
  return (
    <div className="input" style={{ width: 'auto' }}>
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
        {!noEmpty && <option value="">{label}</option>}
        {options.map(([id, name]) => (
          <option key={id} value={id}>{name}</option>
        ))}
      </select>
    </div>
  );
}
