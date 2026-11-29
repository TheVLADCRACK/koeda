'use client';
import { formatMoney } from '@koeda/core';
import { Add01Icon, Cancel01Icon, KanbanIcon, Motorbike02Icon, PackageDeliveredIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import type { DashboardData } from '@/lib/dashboard-data';
import { Banner } from '../form/fields';
import { dayLabel } from '../money/cash-day';

/** Tableau de bord du jour (A-12) : aucun zéro inventé (« — »), l'argent seulement avec le droit dédié. */
export function Dashboard({ data, name, decimals, canCreate }: { data: DashboardData; name: string; decimals: number; canCreate: boolean }) {
  const t = useTranslations('dashboard');
  const locale = useLocale();
  const money = (n: number | null) => (n === null ? t('none') : formatMoney(n, data.currency, decimals, locale));
  const weekday = new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: 'UTC' }).format(new Date(`${data.day}T12:00:00Z`));
  const p = data.pipeline;
  const compare = (now: number, before: number) => {
    if (!before) return null;
    const pct = (now - before) / before;
    const f = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 }).format(Math.abs(pct));
    return pct === 0 ? { text: t('same', { weekday }), cls: 'muted' } : pct > 0 ? { text: t('up', { pct: f, weekday }), cls: 'up' } : { text: t('down', { pct: f, weekday }), cls: 'down' };
  };
  const delivered = compare(p.delivered, p.deliveredBefore);
  const failDiff = p.failed - p.failedBefore;

  return (
    <>
      <div className="pgh">
        <div>
          <h1>{t('hello', { name })}</h1>
          <p className="sub">{t('sub', { date: dayLabel(data.day, locale), weekday })}</p>
        </div>
        {canCreate && (
          <Link className="btn btn-primary btn-sm" href="/orders/new">
            <HugeiconsIcon icon={Add01Icon} className="ico" />
            {t('newOrder')}
            <span className="kbd" aria-hidden="true">N</span>
          </Link>
        )}
      </div>
      {(data.tasks.partners || data.tasks.drivers) && (
        <div style={{ marginBottom: 14 }}>
          <Banner tone="info">
            <span style={{ display: 'flex', gap: 12, justifyContent: 'space-between', flexWrap: 'wrap' }}>
              {t(data.tasks.partners ? 'taskPartners' : 'taskDrivers')}
              <Link className="link" href={data.tasks.partners ? '/partners/new' : '/drivers'}>{t('add')}</Link>
            </span>
          </Banner>
        </div>
      )}
      <div className="kpis">
        <Tile icon={KanbanIcon} title={t('waiting')} value={String(p.pending)} detail={p.late ? t('late', { n: p.late }) : undefined} danger={p.late > 0} href="/orders" />
        <Tile icon={Motorbike02Icon} title={t('running')} value={String(p.running)} detail={t('onRoad', { n: p.onRoad })} href="/orders" />
        <Tile icon={PackageDeliveredIcon} title={t('delivered')} value={p.delivered ? String(p.delivered) : t('none')} detail={p.delivered ? delivered?.text : t('noDelivery')} cls={delivered?.cls} />
        <Tile
          icon={Cancel01Icon}
          title={t('failedCancelled')}
          value={`${p.failed} · ${p.cancelled}`}
          detail={failDiff > 0 ? t('moreFailures', { n: failDiff }) : failDiff < 0 ? t('fewerFailures', { n: -failDiff }) : undefined}
          cls={failDiff > 0 ? 'down' : 'up'}
        />
      </div>

      {data.money ? (
        <div className="money-grid" style={{ marginBottom: 16 }}>
          <section className="card">
            <div className="card-h">
              <h2>{t('money')}</h2>
              <Link className="link" href="/cash">{t('cashLink')}</Link>
            </div>
            <div className="card-b num">
              <Row label={t('collected')} value={money(data.money.collected)} />
              <Row label={t('handed')} value={money(data.money.handed)} />
              <Row label={t('remaining')} value={money(data.money.remaining)} tone={data.money.remaining ? 'var(--orange-text)' : undefined} />
              <Row label={t('toPartners')} value={money(data.money.toPartners)} />
            </div>
          </section>
          <section className="card">
            <div className="card-h">
              <h2>{t('revenue')}</h2>
              <span className="muted" style={{ fontSize: 12 }}>{t('revenueSub')}</span>
            </div>
            <div className="card-b num">
              <Row label={t('fees')} value={money(data.money.fees)} />
              <Row label={t('shipment')} value={money(-data.money.shipment)} />
              <div className="sumrow big">
                <span>{t('margin')}</span>
                <span>{money(data.money.margin)}</span>
              </div>
              <Row label={t('lastWeek', { weekday })} value={money(data.money.marginBefore)} />
            </div>
          </section>
        </div>
      ) : (
        <p className="muted" style={{ marginBottom: 16 }}>{t('restricted')}</p>
      )}

      {data.drivers && data.drivers.length > 0 && (
        <section className="card" style={{ marginBottom: 16, overflowX: 'auto' }}>
          <div className="card-h">
            <h2>{t('drivers')}</h2>
            <Link className="link" href="/drivers">{t('allDrivers')}</Link>
          </div>
          <table className="tbl num">
            <thead>
              <tr>
                <th>{t('cols.driver')}</th>
                <th className="r">{t('cols.running')}</th>
                <th className="r">{t('cols.delivered')}</th>
                <th className="r hm">{t('cols.failed')}</th>
                <th className="r">{t('cols.remaining')}</th>
              </tr>
            </thead>
            <tbody>
              {data.drivers.map((d) => (
                <tr key={d.id}>
                  <td><b>{d.name}</b></td>
                  <td className="r">{d.running}</td>
                  <td className="r">{d.delivered}</td>
                  <td className="r hm">{d.failed}</td>
                  <td className="r" style={d.remaining > 0 ? { color: 'var(--orange-text)', fontWeight: 600 } : undefined}>{money(d.remaining)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
      {(data.stock.below.length > 0 || data.stock.oldParcels > 0) && (
        <Banner tone="warn">
          {t('stock', { below: data.stock.below.length, list: data.stock.below.length ? ` (${data.stock.below.slice(0, 3).join(', ')})` : '', old: data.stock.oldParcels })}
        </Banner>
      )}
    </>
  );
}

function Tile({ icon, title, value, detail, cls, danger, href }: { icon: IconSvgElement; title: string; value: string; detail?: string; cls?: string; danger?: boolean; href?: string }) {
  const body = (
    <>
      <div className="t">
        <i aria-hidden="true"><HugeiconsIcon icon={icon} className="ico" /></i>
        {title}
      </div>
      <div className="v num">{value}</div>
      {detail && <div className={`d ${danger ? 'down' : (cls ?? 'muted')}`}>{detail}</div>}
    </>
  );
  return href ? (
    <Link className="kpi2" href={href} style={{ color: 'inherit', textDecoration: 'none' }}>
      {body}
    </Link>
  ) : (
    <div className="kpi2">{body}</div>
  );
}

function Row({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="sumrow">
      <span className="muted">{label}</span>
      <b style={tone ? { color: tone } : undefined}>{value}</b>
    </div>
  );
}
