'use client';
import { displayPhone, formatMoney, localMinutes } from '@koeda/core';
import { Download04Icon, PrinterIcon, WhatsappIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useLocale, useTranslations } from 'next-intl';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import type { StatementSummary, StatementsData } from '@/lib/statements-data';
import { Banner } from '../form/fields';
import { api } from '../team/api';
import { dayLabel } from './cash-day';
import { DayPicker } from './day-picker';
import { downloadPdf, type PdfDoc } from './pdf';
import { Crumb } from '../shell/crumb';

const REMINDER_HOUR = 20; // heure du rappel des relevés (fixe en V1, comme le seuil de 30 min)

/** Relevés du soir (A-25) : calculés à la demande, document produit dans le navigateur, jamais stocké. */
export function Statements({ data, today, now }: { data: StatementsData; today: string; now: string }) {
  const t = useTranslations('statements');
  const tf = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const path = usePathname();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const money = (n: number) => formatMoney(n, data.currency, data.decimals, locale);
  const plain = (n: number) => new Intl.NumberFormat(locale, { maximumFractionDigits: data.decimals, minimumFractionDigits: data.decimals }).format(n / 10 ** data.decimals);
  const date = dayLabel(data.day, locale).toLowerCase();
  const fullDate = new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${data.day}T12:00:00Z`));
  const todo = data.summaries.filter((s) => !s.sentAt).length;
  const hour = Math.floor(localMinutes(new Date(now), data.timezone) / 60);
  const s = data.selected;
  const time = (iso: string) => new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit', timeZone: data.timezone }).format(new Date(iso));
  const open = (id: string) => router.replace(`${path}?${new URLSearchParams({ ...(data.isToday ? {} : { day: data.day }), partner: id })}`, { scroll: false });

  const title = (n: number | null) => (n ? t('docTitle', { number: n, date: fullDate }) : t('docTitleNew', { date: fullDate }));
  const payoutLine = (x: StatementSummary) => (x.payout ? t('payoutNumber', { operator: x.payout.operator, number: displayPhone(x.payout.number), holder: x.payout.holder }) : t('noPayout'));
  const itemsOf = (l: StatementsData['lines'][number]) => (l.status === 'storage' ? t('storageLine') : l.items);
  const lineLabel = (l: StatementsData['lines'][number]) => (l.status === 'failed' ? `${l.place} (${t('failedTag')})` : l.status === 'cancelled' ? `${l.place} (${t('cancelledTag')})` : l.place);
  const totals = (x: StatementSummary) => [
    { label: t('totalCollected'), value: plain(x.collected) },
    { label: t('fees'), value: plain(-x.fees) },
    { label: t('netDay'), value: plain(x.net) },
    ...(x.previous ? [{ label: t('previous'), value: plain(x.previous) }] : []),
    x.balance >= 0
      ? { label: t('toPay'), value: money(x.balance), strong: true }
      : { label: t('owes'), value: money(-x.balance), strong: true, danger: true },
  ];

  /** Enregistre l'envoi (numéro, totaux) avant de produire le document : le numéro figure dessus. */
  async function record() {
    if (!s) return null;
    setBusy(true);
    const r = await api<{ number: number }>('/api/statements', 'POST', { partnerId: s.partnerId, day: data.day });
    setBusy(false);
    if (!r.ok) {
      setError(r.code === 'network' ? tf('errors.network') : tf('errors.generic'));
      return null;
    }
    setError(null);
    router.refresh();
    return r.data.number;
  }

  function pdfDoc(x: StatementSummary, number: number): PdfDoc {
    return {
      fileName: `${t('file')}-${number}-${x.partner.replace(/[^\p{L}\p{N}]+/gu, '-')}-${data.day}.pdf`,
      title: x.partner.toUpperCase(),
      subtitle: title(number),
      agency: data.agency,
      lines: [t('counts', { received: x.received, delivered: x.delivered, failed: x.failed, cancelled: x.cancelled })],
      table: {
        head: [t('cols.number'), t('cols.product'), t('cols.place'), t('cols.collected'), t('cols.fee'), t('cols.net')],
        body: data.lines.map((l) => [l.number, itemsOf(l), lineLabel(l), plain(l.collected), plain(l.fee), plain(l.net)]),
        right: [3, 4, 5],
      },
      totals: totals(x),
      notes: [payoutLine(x)],
      signature: { before: t('signatureBefore'), word: 'Koeda', url: data.siteUrl },
      date: new Date(`${data.day}T20:00:00Z`),
      id: `${data.prefix}${number}`,
    };
  }

  async function share() {
    const number = await record();
    if (!s || !number) return;
    const text = [
      `*${s.partner.toUpperCase()}* — ${title(number)}`,
      data.agency,
      '',
      t('counts', { received: s.received, delivered: s.delivered, failed: s.failed, cancelled: s.cancelled }),
      ...totals(s).map((x) => `${x.strong ? '*' : ''}${x.label} : ${x.value}${x.strong ? '*' : ''}`),
      payoutLine(s),
      '',
      `${t('signatureBefore')} Koeda${data.siteUrl ? ` ${data.siteUrl}` : ''}`,
    ].join('\n');
    window.open(`https://wa.me/${s.whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  }

  async function pdf() {
    const number = await record();
    if (s && number) await downloadPdf(pdfDoc(s, number));
  }

  async function print() {
    if (await record()) setTimeout(() => window.print(), 300); // le numéro s'affiche d'abord sur l'aperçu
  }

  return (
    <>
      <div className="pgh">
        <div>
          <Crumb path={['money',  'statements']} />
          <h1>{t('title', { date })}</h1>
          <p className="sub">{t('sub', { active: data.summaries.length, todo })}</p>
        </div>
        <DayPicker day={data.day} max={today} label={tf('cash.changeDay')} />
      </div>
      {data.isToday && hour >= REMINDER_HOUR && todo > 0 && (
        <div style={{ marginBottom: 12 }}>
          <Banner tone="warn">{t('reminder', { hour })}</Banner>
        </div>
      )}
      {error && (
        <div style={{ marginBottom: 12 }}>
          <Banner tone="err">{error}</Banner>
        </div>
      )}
      {s && s.balance < 0 && (
        <div style={{ marginBottom: 12 }}>
          <Banner tone="warn">{t('debtor', { partner: s.partner, amount: money(-s.balance), agency: data.agency })}</Banner>
        </div>
      )}
      {!data.summaries.length ? (
        <div className="card card-b" style={{ textAlign: 'center', padding: 32 }}>
          <b>{t('emptyTitle')}</b>
          <p className="muted">{t('emptyHelp')}</p>
        </div>
      ) : (
        <div className="money-grid st-grid">
          <div className="st-list">
            {data.summaries.map((x) => (
              <button key={x.partnerId} type="button" className="st-item" aria-current={x.partnerId === s?.partnerId} onClick={() => open(x.partnerId)}>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <b>{x.partner}</b>
                  <span className="muted" style={{ display: 'block', fontSize: 12 }}>
                    {t('summary', { delivered: x.delivered, failed: x.failed, cancelled: x.cancelled, shipments: x.shipments })}
                  </span>
                </span>
                <span style={{ textAlign: 'right' }}>
                  <b className="num" style={x.balance < 0 ? { color: 'var(--danger-text)' } : undefined}>{money(x.balance)}</b>
                  {x.sentAt && <span className="pill2 accent" style={{ display: 'block', marginTop: 4 }}>{t('sentAt', { time: time(x.sentAt) })}</span>}
                </span>
              </button>
            ))}
          </div>
          <div className="stack-16">
            {s ? (
              <>
                <div className="doc print-doc">
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                    <div>
                      <h2>{s.partner.toUpperCase()}</h2>
                      <p className="muted">{title(s.number)}</p>
                    </div>
                    <b>{data.agency}</b>
                  </div>
                  <p style={{ margin: '12px 0' }}>{t('counts', { received: s.received, delivered: s.delivered, failed: s.failed, cancelled: s.cancelled })}</p>
                  <div style={{ overflowX: 'auto' }}>
                    <table className="tbl num">
                      <thead>
                        <tr>
                          <th>{t('cols.number')}</th>
                          <th>{t('cols.product')}</th>
                          <th className="hm">{t('cols.place')}</th>
                          <th className="r">{t('cols.collected')}</th>
                          <th className="r">{t('cols.fee')}</th>
                          <th className="r">{t('cols.net')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.lines.map((l) => (
                          <tr key={`${l.number}-${l.status}`}>
                            <td>{l.number}</td>
                            <td>{itemsOf(l)}</td>
                            <td className="hm">{lineLabel(l)}</td>
                            <td className="r">{plain(l.collected)}</td>
                            <td className="r">{plain(l.fee)}</td>
                            <td className="r" style={l.net < 0 ? { color: 'var(--danger-text)' } : undefined}>{plain(l.net)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="num" style={{ marginTop: 12 }}>
                    {totals(s).map((x) => (
                      <div key={x.label} className={`sumrow${x.strong ? ' big' : ''}`} style={x.danger ? { color: 'var(--danger-text)' } : undefined}>
                        <span>{x.label}</span>
                        <span>{x.value}</span>
                      </div>
                    ))}
                  </div>
                  <p className="muted" style={{ marginTop: 8 }}>{payoutLine(s)}</p>
                  <p className="muted" style={{ marginTop: 16, fontSize: 12 }}>
                    {t('signatureBefore')}{' '}
                    {data.siteUrl ? <a className="link" href={data.siteUrl} target="_blank" rel="noopener noreferrer">Koeda</a> : 'Koeda'}
                  </p>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={share}>
                    <HugeiconsIcon icon={WhatsappIcon} className="ico" />
                    {t('share')}
                  </button>
                  <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={pdf}>
                    <HugeiconsIcon icon={Download04Icon} className="ico" />
                    {t('download')}
                  </button>
                  <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={print}>
                    <HugeiconsIcon icon={PrinterIcon} className="ico" />
                    {t('print')}
                  </button>
                </div>
              </>
            ) : (
              <div className="card card-b muted" style={{ textAlign: 'center', padding: 32 }}>{t('choose')}</div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
