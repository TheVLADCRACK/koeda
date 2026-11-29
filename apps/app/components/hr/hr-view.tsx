'use client';
import { formatMoney, parseAmount } from '@koeda/core';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState } from 'react';
import type { Bonus, HrData, HrRow } from '@/lib/hr-data';
import { currencyLabel } from '../form/country';
import { Dialog } from '../form/dialog';
import { Banner } from '../form/fields';
import { api } from '../team/api';

export const roleLabel = (t: (k: string) => string, role: string) => (['driver', 'owner', 'member'].includes(role) ? t(`roles.${role}`) : role);
export const personBody = (r: HrRow) => (r.memberId ? { memberId: r.memberId } : { driverId: r.driverId });

/** Salaires et primes (A-45) : fiches employés, commission des livreurs ; primes en ajout seulement. */
export function HrView({ data }: { data: HrData }) {
  const t = useTranslations('hr');
  const tn = useTranslations('network');
  const locale = useLocale();
  const money = (n: number | null) => (n === null ? t('none') : formatMoney(n, data.currency, data.decimals, locale));
  const [open, setOpen] = useState<HrRow | null>(null);
  const [commission, setCommission] = useState(false);
  const month = (d: string | null) => (d ? new Intl.DateTimeFormat(locale, { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${d}T12:00:00Z`)) : t('none'));

  return (
    <>
      <div className="pgh">
        <div>
          <div className="crumb">{tn('steering')} / {t('section')}</div>
          <h1>{t('hrTitle')}</h1>
          <p className="sub">{t('hrSubtitle')}</p>
        </div>
      </div>
      <section className="card card-b" style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap', marginBottom: 16 }}>
        <div style={{ flex: 1, minWidth: 220 }}>
          <b>{t('commission')}</b>
          <p className="muted" style={{ fontSize: 13 }}>{t('commissionHelp')}</p>
        </div>
        <b className="num" style={{ fontSize: 18 }}>{data.commission ? money(data.commission) : t('commissionOff')}</b>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => setCommission(true)}>{t('edit')}</button>
      </section>
      <div className="card" style={{ overflowX: 'auto' }}>
        <table className="tbl num">
          <thead>
            <tr>
              <th>{t('employee')}</th>
              <th className="hm">{t('hired')}</th>
              <th className="r">{t('salary')}</th>
              <th className="r">{t('bonusesMonth')}</th>
            </tr>
          </thead>
          <tbody>
            {data.rows.map((r) => (
              <tr key={r.key} tabIndex={0} style={{ cursor: 'pointer' }} onClick={() => setOpen(r)} onKeyDown={(e) => e.key === 'Enter' && setOpen(r)}>
                <td>
                  <b>{r.name}</b>
                  <span className="muted" style={{ display: 'block', fontSize: 12 }}>{roleLabel(t, r.role)}</span>
                </td>
                <td className="hm">{month(r.hiredOn)}</td>
                <td className="r">{money(r.salary)}</td>
                <td className="r">{money(r.bonuses)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {open && <EmployeeDialog row={open} data={data} onClose={() => setOpen(null)} />}
      {commission && <CommissionDialog data={data} onClose={() => setCommission(false)} />}
    </>
  );
}

export function CommissionDialog({ data, onClose }: { data: HrData; onClose: () => void }) {
  const t = useTranslations('hr');
  const tf = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const id = useId();
  const [amount, setAmount] = useState(data.commission ? String(data.commission / 10 ** data.decimals) : '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function save() {
    setBusy(true);
    const r = await api('/api/hr/commission', 'PUT', { amount });
    setBusy(false);
    if (!r.ok) return setError(r.code === 'invalid_body' ? t('invalid') : tf('errors.generic'));
    router.refresh();
    onClose();
  }
  return (
    <Dialog
      open
      onClose={onClose}
      title={t('commissionTitle')}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>{t('cancel')}</button>
          <button type="button" className="btn btn-primary" disabled={busy} onClick={save}>{t('save')}</button>
        </>
      }
    >
      {error && <Banner tone="err">{error}</Banner>}
      <div className="field">
        <label htmlFor={`${id}-a`}>{t('commissionField')}</label>
        <div className="input" style={{ maxWidth: 220 }}>
          <input id={`${id}-a`} className="num" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d\s.,]/g, ''))} />
          <span className="suf">{currencyLabel(data.currency, locale)}</span>
        </div>
        <span className="help">{t('commissionHelp')}</span>
      </div>
    </Dialog>
  );
}

/** Fiche employé (A-45) : salaire, date d'entrée, notes ; primes ajoutées ou annulées par une prime inverse. */
function EmployeeDialog({ row, data, onClose }: { row: HrRow; data: HrData; onClose: () => void }) {
  const t = useTranslations('hr');
  const tf = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const id = useId();
  const major = (n: number | null) => (n === null ? '' : String(n / 10 ** data.decimals));
  const money = (n: number) => formatMoney(n, data.currency, data.decimals, locale);
  const [salary, setSalary] = useState(major(row.salary));
  const [hiredOn, setHiredOn] = useState(row.hiredOn ?? '');
  const [notes, setNotes] = useState(row.notes ?? '');
  const [bonuses, setBonuses] = useState<Bonus[] | null>(null);
  const [adding, setAdding] = useState(false);
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [on, setOn] = useState(`${data.month === data.current ? new Date().toISOString().slice(0, 10) : `${data.month}-01`}`);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(crypto.randomUUID());
  const query = row.memberId ? `memberId=${row.memberId}` : `driverId=${row.driverId}`;

  useEffect(() => {
    let live = true;
    void api<{ bonuses: Bonus[] }>(`/api/hr/bonuses?${query}`, 'GET').then((r) => live && setBonuses(r.ok ? r.data.bonuses : []));
    return () => {
      live = false;
    };
  }, [query]);

  async function call(url: string, method: string, body: object) {
    setBusy(true);
    const r = await api(url, method, body);
    setBusy(false);
    if (!r.ok) {
      setError(r.code === 'invalid_body' ? t('invalid') : tf('errors.generic'));
      return false;
    }
    setError(null);
    router.refresh();
    return true;
  }

  async function addBonus() {
    const v = parseAmount(amount, data.decimals);
    if (v === null || v <= 0 || reason.trim().length < 3) return setError(t('invalid'));
    if (await call('/api/hr/bonuses', 'POST', { ...personBody(row), amount, reason: reason.trim(), on, clientRequestId: requestId.current })) {
      requestId.current = crypto.randomUUID();
      setAdding(false);
      setAmount('');
      setReason('');
      const r = await api<{ bonuses: Bonus[] }>(`/api/hr/bonuses?${query}`, 'GET');
      if (r.ok) setBonuses(r.data.bonuses);
    }
  }

  async function reverse(b: Bonus) {
    if (await call('/api/hr/bonuses', 'POST', { ...personBody(row), reason: `${b.reason}`.slice(0, 200), on: new Date().toISOString().slice(0, 10), reverses: b.id, clientRequestId: crypto.randomUUID() })) {
      const r = await api<{ bonuses: Bonus[] }>(`/api/hr/bonuses?${query}`, 'GET');
      if (r.ok) setBonuses(r.data.bonuses);
    }
  }

  const date = (d: string) => new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${d}T12:00:00Z`));
  return (
    <Dialog
      open
      onClose={onClose}
      title={`${row.name} · ${t('file', { role: roleLabel(t, row.role).toLowerCase() })}`}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>{t('cancel')}</button>
          <button type="button" className="btn btn-primary" disabled={busy} onClick={async () => (await call('/api/hr/files', 'PUT', { ...personBody(row), salary, hiredOn: hiredOn || null, notes })) && onClose()}>
            {t('save')}
          </button>
        </>
      }
    >
      {error && <Banner tone="err">{error}</Banner>}
      <div className="form2">
        <div className="field">
          <label htmlFor={`${id}-s`}>{t('salaryField')}</label>
          <div className="input">
            <input id={`${id}-s`} className="num" inputMode="decimal" value={salary} onChange={(e) => setSalary(e.target.value.replace(/[^\d\s.,]/g, ''))} />
            <span className="suf">{currencyLabel(data.currency, locale)}</span>
          </div>
        </div>
        <div className="field">
          <label htmlFor={`${id}-h`}>{t('hiredField')}</label>
          <div className="input"><input id={`${id}-h`} type="date" value={hiredOn} onChange={(e) => setHiredOn(e.target.value)} /></div>
        </div>
      </div>
      <div className="field">
        <label htmlFor={`${id}-n`}>{t('notes')}</label>
        <textarea id={`${id}-n`} className="ta" maxLength={1000} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>
      <div className="sumrow" style={{ alignItems: 'center' }}>
        <b>{t('bonuses')}</b>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setAdding(!adding)}>{t('addBonus')}</button>
      </div>
      {adding && (
        <div className="obj">
          <div className="form2">
            <div className="field">
              <label htmlFor={`${id}-ba`}>{t('bonusAmount')}</label>
              <div className="input"><input id={`${id}-ba`} className="num" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d\s.,]/g, ''))} /></div>
            </div>
            <div className="field">
              <label htmlFor={`${id}-bo`}>{t('bonusOn')}</label>
              <div className="input"><input id={`${id}-bo`} type="date" value={on} onChange={(e) => setOn(e.target.value)} /></div>
            </div>
          </div>
          <div className="field">
            <label htmlFor={`${id}-br`}>{t('bonusReason')}</label>
            <div className="input"><input id={`${id}-br`} maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} /></div>
          </div>
          <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={addBonus}>{t('addBonus')}</button>
        </div>
      )}
      <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
        {bonuses?.length === 0 && <li className="muted">{t('noBonus')}</li>}
        {bonuses?.map((b) => (
          <li key={b.id} className="sumrow num" style={{ borderBottom: '1px solid var(--border)', alignItems: 'center' }}>
            <span style={{ minWidth: 0 }}>
              {b.amount < 0 ? t('correction', { reason: b.reason }) : b.reason}
              {b.reversed && <span className="pill2 warn" style={{ marginLeft: 6 }}>{t('reversed')}</span>}
              <span className="muted" style={{ display: 'block', fontSize: 12 }}>{t('by', { date: date(b.on), name: b.by ?? '—' })}</span>
            </span>
            <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <b style={b.amount < 0 ? { color: 'var(--danger-text)' } : undefined}>{money(b.amount)}</b>
              {b.amount > 0 && !b.reversed && (
                <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => reverse(b)}>{t('reverse')}</button>
              )}
            </span>
          </li>
        ))}
      </ul>
    </Dialog>
  );
}
