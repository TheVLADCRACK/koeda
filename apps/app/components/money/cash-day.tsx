'use client';
import { formatMoney } from '@koeda/core';
import { Coins01Icon, DeliveryReturn01Icon, Download04Icon, MoneyReceive01Icon, Wallet01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import type { CashRow } from '@/lib/cash-data';
import { downloadCsv } from './csv';
import { DayPicker } from './day-picker';
import { Crumb } from '../shell/crumb';

type Data = { currency: string; decimals: number; timezone: string; day: string; isToday: boolean; rows: CashRow[] };

export const dayLabel = (day: string, locale: string) => {
  const s = new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${day}T12:00:00Z`));
  return s.charAt(0).toUpperCase() + s.slice(1);
};

/** Caisse du jour (A-23) : une ligne par livreur, total en bas ; le système suit, il ne bloque pas. */
export function CashDay({ data, today }: { data: Data; today: string }) {
  const t = useTranslations('cash');
  const locale = useLocale();
  const money = (n: number) => formatMoney(n, data.currency, data.decimals, locale);
  const sum = (f: (r: CashRow) => number) => data.rows.reduce((a, r) => a + f(r), 0);
  const total = {
    delivered: sum((r) => r.delivered),
    collected: sum((r) => r.collectedDay),
    handed: sum((r) => r.handedDay),
    handovers: sum((r) => r.handoversDay),
    remaining: sum((r) => Math.max(0, r.remaining)),
    withRemaining: data.rows.filter((r) => r.remaining > 0).length,
    parcels: sum((r) => r.parcels),
    parcelsOld: sum((r) => r.parcelsOld),
  };
  const major = (n: number) => String(n / 10 ** data.decimals);
  const exportCsv = () =>
    downloadCsv(
      `${t('csvFile')}-${data.day}`,
      [t('driver'), t('delivered'), t('collected'), t('handedCol'), t('remainingCol'), t('parcels')],
      data.rows.map((r) => [r.name, String(r.delivered), major(r.collectedDay), major(r.handedDay), major(r.remaining), String(r.parcels)]),
      t('signature'),
    );

  return (
    <>
      <div className="pgh">
        <div>
          <Crumb path={['money',  'cash']} />
          <h1>{t('title')}</h1>
          <p className="sub">
            {dayLabel(data.day, locale)}
            {data.isToday && ` · ${t('live')}`}
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <DayPicker day={data.day} max={today} label={t('changeDay')} />
          <button type="button" className="btn btn-secondary btn-sm" disabled={!data.rows.length} onClick={exportCsv}>
            <HugeiconsIcon icon={Download04Icon} className="ico" />
            {t('export')}
          </button>
        </div>
      </div>
      <div className="kpis">
        <Kpi icon={Coins01Icon} title={t('collected')} value={money(total.collected)} detail={t('deliveries', { n: total.delivered })} />
        <Kpi icon={MoneyReceive01Icon} title={t('handed')} value={money(total.handed)} detail={t('handovers', { n: total.handovers })} />
        <Kpi icon={Wallet01Icon} title={t('remaining')} value={money(total.remaining)} detail={t('drivers', { n: total.withRemaining })} tone={total.remaining > 0 ? 'var(--orange-text)' : undefined} />
        <Kpi icon={DeliveryReturn01Icon} title={t('parcels')} value={String(total.parcels)} detail={total.parcelsOld ? t('parcelsOld', { n: total.parcelsOld }) : ''} down={total.parcelsOld > 0} />
      </div>
      {data.rows.length ? (
        <div className="card" style={{ overflowX: 'auto' }}>
          <table className="tbl num">
            <thead>
              <tr>
                <th>{t('driver')}</th>
                <th className="r hm">{t('delivered')}</th>
                <th className="r">{t('collected')}</th>
                <th className="r hm">{t('handedCol')}</th>
                <th className="r">{t('remainingCol')}</th>
                <th className="r hm">{t('parcels')}</th>
                <th className="r"><span className="sr-only">{t('open')}</span></th>
              </tr>
            </thead>
            <tbody>
              {data.rows.map((r) => (
                <tr key={r.driverId}>
                  <td><b>{r.name}</b></td>
                  <td className="r hm">{r.delivered}</td>
                  <td className="r">{money(r.collectedDay)}</td>
                  <td className="r hm">{money(r.handedDay)}</td>
                  <td className="r" style={r.remaining > 0 ? { color: 'var(--orange-text)', fontWeight: 600 } : undefined}>{money(r.remaining)}</td>
                  <td className="r hm" style={r.parcelsOld ? { color: 'var(--danger-text)', fontWeight: 600 } : undefined}>{r.parcels}</td>
                  <td className="r">
                    <Link className="link" href={`/cash/${r.driverId}${data.isToday ? '' : `?day=${data.day}`}`}>{t('open')}</Link>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td>{t('total')}</td>
                <td className="r hm">{total.delivered}</td>
                <td className="r">{money(total.collected)}</td>
                <td className="r hm">{money(total.handed)}</td>
                <td className="r">{money(total.remaining)}</td>
                <td className="r hm">{total.parcels}</td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      ) : (
        <div className="card card-b" style={{ textAlign: 'center', padding: 32 }}>
          <b>{t('empty')}</b>
          <p className="muted">{t('emptyHelp')}</p>
        </div>
      )}
    </>
  );
}

export function Kpi({ icon, title, value, detail, tone, down }: { icon: Parameters<typeof HugeiconsIcon>[0]['icon']; title: string; value: string; detail?: string; tone?: string; down?: boolean }) {
  return (
    <div className="kpi2">
      <div className="t">
        <i><HugeiconsIcon icon={icon} className="ico" /></i>
        {title}
      </div>
      <div className="v num" style={tone ? { color: tone } : undefined}>{value}</div>
      {detail ? <div className={`d ${down ? 'down' : 'muted'}`}>{detail}</div> : null}
    </div>
  );
}
