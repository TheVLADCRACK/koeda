'use client';
import { ArrowDown01Icon, Copy01Icon, Tick02Icon, Wrench01Icon } from '@hugeicons/core-free-icons';
import { lockup } from '@koeda/ui/illustrations';
import { HugeiconsIcon } from '@hugeicons/react';
import { useEffect, useRef, useState, useTransition } from 'react';
import { Svg } from './svg';
import { endMaintenance, setErrorStatus, setPrice, startMaintenance } from '@/lib/actions';

/** C-21 : portée, début (maintenant ou programmé), fin prévue, motif interne, message bilingue et aperçu en direct. */
export function MaintenanceForm({ aside }: { aside: React.ReactNode }) {
  const [f, setF] = useState({ scope: 'payments' as 'platform' | 'payments' | 'backoffice' | 'partner' | 'driver', fr: '', en: '', reason: '', startsAt: '', endsAt: '' });
  const [lang, setLang] = useState<'fr' | 'en'>('fr');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const run = (later: boolean) =>
    start(async () => {
      const r = await startMaintenance({ scope: f.scope, fr: f.fr, en: f.en, reason: f.reason, startsAt: later && f.startsAt ? `${f.startsAt}:00` : null, endsAt: f.endsAt ? `${f.endsAt}:00` : null });
      setMsg(r.ok ? { ok: true, text: later ? 'Maintenance programmée.' : 'Maintenance activée.' } : { ok: false, text: r.error });
      if (r.ok) setF({ ...f, fr: '', en: '', reason: '', startsAt: '', endsAt: '' });
    });
  const title = { platform: 'Koeda en maintenance', payments: 'Paiements en maintenance', backoffice: 'Back-office en maintenance', partner: 'Espace partenaire en maintenance', driver: 'App livreur en maintenance' }[f.scope];
  return (
    <div className="lgrid">
      <div className="card">
        <div className="card-h"><h3>Programmer ou activer</h3></div>
        <div style={{ padding: '14px 16px' }}>
          {msg && <div className={`banner ${msg.ok ? 'ok' : 'err'}`} style={{ marginBottom: 12 }}>{msg.text}</div>}
          <div className="lbl">Portée</div>
          <div className="reasons" role="radiogroup" aria-label="Portée">
            <button type="button" role="radio" aria-checked={f.scope === 'platform'} className={f.scope === 'platform' ? 'on3' : undefined} onClick={() => setF({ ...f, scope: 'platform' })}>Toute la plateforme</button>
            <button type="button" role="radio" aria-checked={f.scope !== 'platform'} className={f.scope !== 'platform' ? 'on3' : undefined} onClick={() => setF({ ...f, scope: f.scope === 'platform' ? 'payments' : f.scope })}>Un service</button>
          </div>
          {f.scope !== 'platform' && (
            <div className="input">
              <select aria-label="Service" value={f.scope} onChange={(e) => setF({ ...f, scope: e.target.value as typeof f.scope })}>
                <option value="payments">Paiements (KPay)</option>
                <option value="backoffice">Back-office</option>
                <option value="partner">Espace partenaire</option>
                <option value="driver">App livreur</option>
              </select>
            </div>
          )}
          <div className="row2" style={{ marginTop: 12 }}>
            <div className="field">
              <label htmlFor="m-start">Début</label>
              <div className="input num"><input id="m-start" type="datetime-local" value={f.startsAt} onChange={(e) => setF({ ...f, startsAt: e.target.value })} placeholder="Dès maintenant" /></div>
            </div>
            <div className="field">
              <label htmlFor="m-end">Fin prévue</label>
              <div className="input num"><input id="m-end" type="datetime-local" value={f.endsAt} onChange={(e) => setF({ ...f, endsAt: e.target.value })} /></div>
            </div>
          </div>
          <div className="field">
            <label htmlFor="m-reason">Motif interne</label>
            <div className="input"><input id="m-reason" maxLength={300} value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} /></div>
          </div>
          <div className="field">
            <label htmlFor="m-msg">Message aux agences</label>
            <span className="seg2" role="group" aria-label="Langue" style={{ marginBottom: 8 }}>
              {(['fr', 'en'] as const).map((l) => (
                <a key={l} role="button" tabIndex={0} className={lang === l ? 'on2' : undefined} aria-pressed={lang === l} onClick={() => setLang(l)} onKeyDown={(e) => e.key === 'Enter' && setLang(l)} style={{ cursor: 'pointer' }}>{l === 'fr' ? 'Français' : 'English'}</a>
              ))}
            </span>
            <textarea id="m-msg" className="ta" maxLength={300} value={f[lang]} onChange={(e) => setF({ ...f, [lang]: e.target.value })} />
          </div>
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-secondary btn-sm" disabled={pending || !f.startsAt} title={f.startsAt ? undefined : 'Choisissez une date de début'} onClick={() => run(true)}>Programmer</button>
            <button type="button" className="btn btn-danger btn-sm" disabled={pending} onClick={() => run(false)}>Activer maintenant</button>
          </div>
        </div>
      </div>
      <div>
        <div className="card">
          <div className="card-h"><h3>Aperçu de la page</h3></div>
          <div style={{ padding: '14px 16px' }}>
            <div className="mprev">
              <Svg art={lockup} role="img" aria-label="Koeda" style={{ height: 18, width: 'auto', color: 'var(--text)' }} />
              <div className="halo2" style={{ margin: '14px auto 8px' }}><HugeiconsIcon icon={Wrench01Icon} className="ico" /></div>
              <b>{title}</b>
              <p className="muted">{f[lang] || (lang === 'fr' ? 'Votre message aux agences s’affichera ici.' : 'Your message to agencies will appear here.')}</p>
            </div>
          </div>
        </div>
        <div style={{ height: 16 }} />
        {aside}
      </div>
    </div>
  );
}

export function EndMaintenance({ id, link }: { id: string; link?: boolean }) {
  const [pending, start] = useTransition();
  if (link) return <button type="button" className="link" style={{ border: 0, background: 'none', padding: 0, font: 'inherit', cursor: 'pointer' }} disabled={pending} onClick={() => start(async () => void (await endMaintenance(id)))}>Rétablir</button>;
  return <button type="button" className="btn btn-secondary btn-sm" disabled={pending} onClick={() => start(async () => void (await endMaintenance(id)))}>Rétablir</button>;
}

const ERR: Record<string, [string, string]> = { new: ['Nouvelle', 'ech'], open: ['En cours', 'cours'], resolved: ['Résolue', 'ann'], ignored: ['Ignorée', 'ann'] };

/** Statut d'une erreur (C-20) : puce avec liste déroulante (nouvelle, en cours, résolue, ignorée). */
export function ErrorStatus({ id, status }: { id: string; status: string }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const click = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', click);
    return () => document.removeEventListener('mousedown', click);
  }, [open]);
  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button type="button" className="chip" aria-haspopup="listbox" aria-expanded={open} disabled={pending} onClick={() => setOpen(!open)}>
        <span className={`st ${ERR[status]?.[1] ?? ''}`}>{ERR[status]?.[0] ?? status}</span>
        <HugeiconsIcon icon={ArrowDown01Icon} className="ico" />
      </button>
      {open && (
        <div className="pop" role="listbox" style={{ right: 0, top: 38, width: 200, zIndex: 30 }}>
          {(['open', 'resolved', 'ignored'] as const).map((s) => (
            <button key={s} type="button" role="option" aria-selected={s === status} className={`it${s === status ? ' hl' : ''}`} onClick={() => (setOpen(false), s !== status && start(async () => void (await setErrorStatus(id, s))))}>
              {{ open: 'Prendre en charge', resolved: 'Marquer résolue', ignored: 'Ignorer' }[s]}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** « Copier le code » (C-20), avec la confirmation animée « Copié ». */
export function CopyCode({ code }: { code: string }) {
  const [on, setOn] = useState(false);
  return (
    <button
      type="button"
      className="btn btn-secondary btn-sm"
      onClick={() =>
        void navigator.clipboard.writeText(code).then(
          () => (setOn(true), setTimeout(() => setOn(false), 1200)),
          (e: unknown) => console.warn('Copie refusée', e),
        )
      }
    >
      <HugeiconsIcon icon={on ? Tick02Icon : Copy01Icon} className="ico" />
      {on ? 'Copié' : 'Copier le code'}
    </button>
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
