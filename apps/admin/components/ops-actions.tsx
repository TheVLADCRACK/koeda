'use client';
import { useState, useTransition } from 'react';
import { endMaintenance, setErrorStatus, setPrice, startMaintenance } from '@/lib/actions';

/** C-21 : portée, fin prévue, motif interne, message aux agences en français et en anglais. */
export function StartMaintenance() {
  const [f, setF] = useState({ scope: 'payments' as 'platform' | 'payments', fr: '', en: '', reason: '', endsAt: '' });
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div style={{ marginTop: 12 }}>
      <h3 style={{ marginTop: 0 }}>Activer une maintenance</h3>
      {error && <div className="banner err"><span>{error}</span></div>}
      <div className="field">
        <span className="lbl">Portée</span>
        <span className="seg2" role="radiogroup" aria-label="Portée">
          {(['payments', 'platform'] as const).map((s) => (
            <label key={s}>
              <input type="radio" name="scope" checked={f.scope === s} onChange={() => setF({ ...f, scope: s })} />
              {s === 'platform' ? 'Toute la plateforme' : 'Paiements (KPay)'}
            </label>
          ))}
        </span>
      </div>
      <div className="form2">
        <div className="field">
          <label htmlFor="m-end">Fin prévue (facultatif)</label>
          <div className="input"><input id="m-end" type="datetime-local" value={f.endsAt} onChange={(e) => setF({ ...f, endsAt: e.target.value })} /></div>
        </div>
        <div className="field">
          <label htmlFor="m-reason">Motif interne</label>
          <div className="input"><input id="m-reason" maxLength={300} value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} /></div>
        </div>
      </div>
      <div className="field">
        <label htmlFor="m-fr">Message aux agences · français</label>
        <textarea id="m-fr" className="ta" maxLength={300} value={f.fr} onChange={(e) => setF({ ...f, fr: e.target.value })} />
      </div>
      <div className="field">
        <label htmlFor="m-en">Message aux agences · English</label>
        <textarea id="m-en" className="ta" maxLength={300} value={f.en} onChange={(e) => setF({ ...f, en: e.target.value })} />
      </div>
      <button
        type="button"
        className="btn btn-danger"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await startMaintenance({ ...f, endsAt: f.endsAt ? `${f.endsAt}:00` : null });
            setError(r.ok ? null : r.error);
            if (r.ok) setF({ ...f, fr: '', en: '', reason: '' });
          })
        }
      >
        Activer maintenant
      </button>
    </div>
  );
}

export function EndMaintenance({ id }: { id: string }) {
  const [pending, start] = useTransition();
  return <button type="button" className="btn btn-secondary btn-sm" disabled={pending} onClick={() => start(async () => void (await endMaintenance(id)))}>Rétablir</button>;
}

export function ErrorStatus({ id, status }: { id: string; status: string }) {
  const [pending, start] = useTransition();
  return (
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
      {(['open', 'resolved', 'ignored'] as const).filter((s) => s !== status).map((s) => (
        <button key={s} type="button" className="btn btn-secondary btn-sm" disabled={pending} onClick={() => start(async () => void (await setErrorStatus(id, s)))}>
          {{ open: 'Prendre en charge', resolved: 'Marquer résolue', ignored: 'Ignorer' }[s]}
        </button>
      ))}
    </div>
  );
}

/** C-24 : nouveau prix historisé (nouveaux paiements seulement). */
export function PriceCell({ plan, currency, value, canWrite }: { plan: 'essentiel' | 'pro' | 'business'; currency: 'XAF' | 'XOF'; value: number; canWrite: boolean }) {
  const [v, setV] = useState(String(value));
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  if (!canWrite) return <span className="num">{value.toLocaleString('fr')}</span>;
  return (
    <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
      <span className="input" style={{ width: 110 }}>
        <input className="num" inputMode="numeric" aria-label={`Prix ${plan} ${currency}`} value={v} onChange={(e) => setV(e.target.value.replace(/\D/g, ''))} />
      </span>
      {Number(v) !== value && (
        <button
          type="button"
          className="btn btn-primary btn-sm"
          disabled={pending}
          onClick={() => {
            if (!confirm(`Nouveau prix ${plan} ${currency} : ${value} → ${v}. Il s'applique aux paiements à partir d'aujourd'hui ; les abonnements en cours gardent leur prix.`)) return;
            start(async () => {
              const r = await setPrice(plan, currency, Number(v));
              setMsg(r.ok ? 'Enregistré' : r.error);
            });
          }}
        >
          OK
        </button>
      )}
      {msg && <span className="muted" style={{ fontSize: 12 }}>{msg}</span>}
    </span>
  );
}
