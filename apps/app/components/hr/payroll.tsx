'use client';
import { formatMoney, parseAmount } from '@koeda/core';
import { Add01Icon, Download04Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useLocale, useTranslations } from 'next-intl';
import { usePathname, useRouter } from 'next/navigation';
import { useId, useRef, useState } from 'react';
import type { HrData } from '@/lib/hr-data';
import { Dialog } from '../form/dialog';
import { Banner } from '../form/fields';
import { downloadPdf } from '../money/pdf';
import { api } from '../team/api';
import { CommissionDialog, personBody, roleLabel } from './hr-view';

/** Paie du mois (A-34) : salaire + primes + commissions = net à payer ; récapitulatif PDF dans le navigateur. */
export function Payroll({ data, siteUrl }: { data: HrData; siteUrl: string | null }) {
  const t = useTranslations('hr');
  const tf = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const path = usePathname();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [commission, setCommission] = useState(false);
  const [addingBonus, setAddingBonus] = useState(false);
  const money = (n: number | null) => (n === null ? t('none') : formatMoney(n, data.currency, data.decimals, locale));
  const monthName = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${data.month}-01T12:00:00Z`));
  const rows = data.rows.filter((r) => r.salary || r.bonuses || r.commissions || r.paid);
  const total = rows.reduce((a, r) => a + (r.paid?.net ?? r.net), 0);

  async function markPaid(key: string, body: object) {
    setBusy(key);
    const r = await api('/api/hr/payroll/paid', 'POST', { ...body, month: data.month });
    setBusy(null);
    if (!r.ok) return setError(tf('errors.generic'));
    router.refresh();
  }

  function pdf() {
    void downloadPdf({
      fileName: `${t('file_')}-${data.month}.pdf`,
      title: t('payrollTitle', { month: monthName }).toUpperCase(),
      subtitle: data.commission ? t('commissionOn', { amount: money(data.commission) }) : t('commissionDisabled'),
      agency: data.agency,
      table: {
        head: [t('employee'), t('salary'), t('bonuses'), t('commissions'), t('net'), t('state')],
        body: rows.map((r) => [`${r.name} (${roleLabel(t, r.role)})`, money(r.salary ?? 0), money(r.bonuses), money(r.commissions), money(r.paid?.net ?? r.net), r.paid ? t('paid') : t('toPay')]),
        right: [1, 2, 3, 4],
      },
      totals: [{ label: t('total'), value: money(total), strong: true }],
      signature: { before: t('signatureBefore'), word: 'Koeda', url: siteUrl },
      date: new Date(`${data.month}-01T12:00:00Z`),
      id: `P${data.month}`,
    });
  }

  return (
    <>
      <div className="pgh">
        <div>
          <div className="crumb">{tf('network.steering')} / {t('section')}</div>
          <h1>{t('payrollTitle', { month: monthName })}</h1>
          <p className="sub">{t('payrollSubtitle')}</p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <div className="input" style={{ width: 'auto' }}>
            <input type="month" aria-label={monthName} value={data.month} max={data.current} onChange={(e) => e.target.value && router.replace(`${path}?month=${e.target.value}`)} />
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setAddingBonus(true)}>
            <HugeiconsIcon icon={Add01Icon} className="ico" />
            {t('addBonus')}
          </button>
          <button type="button" className="btn btn-primary btn-sm" disabled={!rows.length} onClick={pdf}>
            <HugeiconsIcon icon={Download04Icon} className="ico" />
            {t('summaryPdf')}
          </button>
        </div>
      </div>
      <div style={{ marginBottom: 12 }}>
        <Banner tone="info">
          {data.commission ? t('commissionOn', { amount: money(data.commission) }) : t('commissionDisabled')}{' '}
          <button type="button" className="link" style={{ background: 'none', border: 0, font: 'inherit', cursor: 'pointer', padding: 0 }} onClick={() => setCommission(true)}>
            {t('edit')}
          </button>
        </Banner>
      </div>
      {error && <Banner tone="err">{error}</Banner>}
      {rows.length === 0 ? (
        <div className="card card-b" style={{ textAlign: 'center', padding: 32 }}>
          <b>{t('payrollEmpty')}</b>
          <p className="muted">{t('payrollEmptyHelp')}</p>
        </div>
      ) : (
      <div className="card" style={{ overflowX: 'auto' }}>
        <table className="tbl num">
          <thead>
            <tr>
              <th>{t('employee')}</th>
              <th className="r hm">{t('salary')}</th>
              <th className="r hm">{t('bonuses')}</th>
              <th className="r hm">{t('commissions')}</th>
              <th className="r">{t('net')}</th>
              <th>{t('state')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key}>
                <td>
                  <b>{r.name}</b>
                  <span className="muted" style={{ display: 'block', fontSize: 12 }}>
                    {roleLabel(t, r.role)}
                    {r.driverId && ` · ${t('deliveries', { n: r.deliveries })}`}
                  </span>
                </td>
                <td className="r hm">{money(r.salary)}</td>
                <td className="r hm">{money(r.bonuses)}</td>
                <td className="r hm">{money(r.commissions)}</td>
                <td className="r"><b>{money(r.paid?.net ?? r.net)}</b></td>
                <td>
                  {r.paid ? (
                    <span className="bdg ok">{t('paid')}</span>
                  ) : (
                    <span style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                      <span className="bdg rep">{t('toPay')}</span>
                      <button type="button" className="btn btn-ghost btn-sm" disabled={busy === r.key} onClick={() => markPaid(r.key, personBody(r))}>{t('markPaid')}</button>
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
          {rows.length > 0 && (
            <tfoot>
              <tr>
                <td>{t('total')}</td>
                <td className="hm" />
                <td className="hm" />
                <td className="hm" />
                <td className="r">{money(total)}</td>
                <td />
              </tr>
            </tfoot>
          )}
        </table>
      </div>
      )}
      {commission && <CommissionDialog data={data} onClose={() => setCommission(false)} />}
      {addingBonus && <AddBonusDialog data={data} onClose={() => setAddingBonus(false)} />}
    </>
  );
}

function AddBonusDialog({ data, onClose }: { data: HrData; onClose: () => void }) {
  const t = useTranslations('hr');
  const tf = useTranslations();
  const router = useRouter();
  const id = useId();
  const [key, setKey] = useState(data.rows[0]?.key ?? '');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [on, setOn] = useState(`${data.month === data.current ? new Date().toISOString().slice(0, 10) : `${data.month}-01`}`);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(crypto.randomUUID());
  const row = data.rows.find((r) => r.key === key);

  async function save() {
    const v = parseAmount(amount, data.decimals);
    if (!row || v === null || v <= 0 || reason.trim().length < 3) return setError(t('invalid'));
    setBusy(true);
    const r = await api('/api/hr/bonuses', 'POST', { ...personBody(row), amount, reason: reason.trim(), on, clientRequestId: requestId.current });
    setBusy(false);
    if (!r.ok) return setError(r.code === 'invalid_body' ? t('invalid') : tf('errors.generic'));
    router.refresh();
    onClose();
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={t('addBonus')}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>{t('cancel')}</button>
          <button type="button" className="btn btn-primary" disabled={busy} onClick={save}>{t('save')}</button>
        </>
      }
    >
      {error && <Banner tone="err">{error}</Banner>}
      <div className="field">
        <label htmlFor={`${id}-e`}>{t('employee')}</label>
        <div className="input">
          <select id={`${id}-e`} value={key} onChange={(e) => setKey(e.target.value)}>
            {data.rows.map((r) => (
              <option key={r.key} value={r.key}>{r.name} · {roleLabel(t, r.role)}</option>
            ))}
          </select>
        </div>
      </div>
      <div className="field">
        <label htmlFor={`${id}-a`}>{t('bonusAmount')}</label>
        <div className="input" style={{ maxWidth: 220 }}>
          <input id={`${id}-a`} className="num" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d\s.,]/g, ''))} />
        </div>
      </div>
      <div className="field">
        <label htmlFor={`${id}-o`}>{t('bonusOn')}</label>
        <div className="input" style={{ maxWidth: 220 }}>
          <input id={`${id}-o`} type="date" value={on} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setOn(e.target.value)} />
        </div>
      </div>
      <div className="field" style={{ marginBottom: 0 }}>
        <label htmlFor={`${id}-r`}>{t('bonusReason')}</label>
        <div className="input">
          <input id={`${id}-r`} value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} />
        </div>
      </div>
    </Dialog>
  );
}
