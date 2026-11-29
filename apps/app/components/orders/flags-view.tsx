'use client';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useId, useState } from 'react';
import type { CustomerFlag } from '@/lib/customers-data';
import { PhoneField } from '../form/country';
import { Dialog } from '../form/dialog';
import { Banner } from '../form/fields';
import { api } from '../team/api';

/** Paramètres › Clients signalés : la liste noire de l'agence, avec l'historique de chaque numéro. */
export function FlagsView({ flags, country, canEdit }: { flags: CustomerFlag[]; country: string; canEdit: boolean }) {
  const t = useTranslations('flags');
  const tp = useTranslations('pipeline');
  const tf = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const id = useId();
  const [removing, setRemoving] = useState<CustomerFlag | null>(null);
  const [adding, setAdding] = useState(false);
  const [phone, setPhone] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ field?: string; text: string } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const date = (iso: string) => new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(new Date(iso));

  async function remove() {
    if (!removing || busy) return;
    setBusy(true);
    const r = await api(`/api/customer-flags/${removing.id}`, 'DELETE');
    setBusy(false);
    if (r.ok || r.code === 'not_found') {
      setRemoving(null);
      setNotice(t('removed'));
      router.refresh();
    } else setError({ text: r.code === 'network' ? tf('errors.network') : tf('errors.generic') });
  }

  async function add() {
    if (busy) return;
    if (reason.trim().length < 3) return setError({ field: 'reason', text: tp('flagDialog.reason') });
    setBusy(true);
    const r = await api('/api/customer-flags', 'POST', { phone, reason: reason.trim() });
    setBusy(false);
    if (r.ok) {
      setAdding(false);
      setPhone('');
      setReason('');
      setNotice(tp('flagDialog.done'));
      return router.refresh();
    }
    if (r.code === 'invalid_phone') return setError({ field: 'phone', text: tf('fields.phoneErrors.invalid') });
    setError({ text: r.code === 'already_flagged' ? tp('flagDialog.already') : r.code === 'network' ? tf('errors.network') : tf('errors.generic') });
  }

  return (
    <div className="card">
      <div className="card-h" style={{ display: 'flex', gap: 12, alignItems: 'flex-start', flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 220 }}>
          <h2 style={{ fontSize: 16, fontWeight: 600 }}>{t('title')}</h2>
          <p className="muted" style={{ fontSize: 13 }}>{t('subtitle')}</p>
        </div>
        {canEdit && (
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setAdding(true); setError(null); }}>
            {t('add')}
          </button>
        )}
      </div>
      {notice && (
        <div style={{ padding: '0 16px 12px' }}>
          <Banner tone="ok" onClose={() => setNotice(null)}>{notice}</Banner>
        </div>
      )}
      {flags.length ? (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
          {flags.map((f) => (
            <li key={f.id} style={{ display: 'flex', gap: 12, alignItems: 'flex-start', flexWrap: 'wrap', padding: '12px 16px', borderTop: '1px solid var(--border)' }}>
              <div style={{ flex: '1 1 240px', minWidth: 0 }}>
                <b className="num">{f.display}</b>
                <span className="bdg ko" style={{ marginLeft: 8 }}>{f.reason}</span>
                <div className="muted num" style={{ fontSize: 12, marginTop: 4 }}>
                  {t('by')} {f.by ?? t('someone')}, {date(f.createdAt)} · {t('stats', f.stats)}
                </div>
              </div>
              {canEdit && (
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setRemoving(f); setError(null); }}>
                  {t('remove')}
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <div className="card-b" style={{ textAlign: 'center', padding: 28 }}>
          <b>{t('empty')}</b>
          <p className="muted">{t('emptyHelp')}</p>
        </div>
      )}

      <Dialog
        open={!!removing}
        onClose={() => setRemoving(null)}
        title={removing ? t('removeTitle', { phone: removing.display }) : ''}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setRemoving(null)}>{tp('back')}</button>
            <button type="button" className="btn btn-primary" disabled={busy} aria-busy={busy} onClick={remove}>{t('remove')}</button>
          </>
        }
      >
        <p>{t('removeLead')}</p>
        {error && !error.field && <p className="help err" role="alert">{error.text}</p>}
      </Dialog>

      <Dialog
        open={adding}
        onClose={() => setAdding(false)}
        title={t('addTitle')}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setAdding(false)}>{tp('back')}</button>
            <button type="button" className="btn btn-danger" disabled={busy} aria-busy={busy} onClick={add}>{tp('flagDialog.confirm')}</button>
          </>
        }
      >
        <PhoneField label={t('phone')} country={country} value={phone} error={error?.field === 'phone' ? error.text : undefined} autoComplete="off" onChange={(v) => { setPhone(v); setError(null); }} />
        <div className="field">
          <label htmlFor={`${id}-reason`}>{tp('flagDialog.reason')}</label>
          <textarea id={`${id}-reason`} className="ta" maxLength={200} placeholder={tp('flagDialog.placeholder')} value={reason} onChange={(e) => { setReason(e.target.value); setError(null); }} />
          {error?.field === 'reason' && <span className="help err">{error.text}</span>}
        </div>
        {error && !error.field && <p className="help err" role="alert">{error.text}</p>}
      </Dialog>
    </div>
  );
}
