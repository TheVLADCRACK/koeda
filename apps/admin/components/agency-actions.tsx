'use client';
import { useEffect, useRef, useState, useTransition } from 'react';
import { addNote, offerDays, setSuspension } from '@/lib/actions';

const DAY = 86_400_000;
const fmt = (ms: number) => new Intl.DateTimeFormat('fr', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(ms));

/** Boîte de dialogue du système (DESIGN.md) : modale native avec fond assombri, Échap pour fermer. */
export function Modal({ title, onClose, children, footer }: { title: string; onClose: () => void; children: React.ReactNode; footer: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  return (
    <dialog ref={ref} className="dlg" aria-labelledby="dlg-title" onClose={onClose}>
      <div className="hd"><h2 id="dlg-title">{title}</h2></div>
      <div className="bd">{children}</div>
      <div className="ft">{footer}</div>
    </dialog>
  );
}

/** Offrir des jours / prolonger l'essai (C-08, C-12) : 1 à 365 jours, motif obligatoire, double clic sans effet. */
export function OfferDays({ agencies, label = 'Offrir des jours' }: { agencies: { id: string; name: string; endsAt: string | null }[]; label?: string }) {
  const [open, setOpen] = useState(false);
  const [days, setDays] = useState(14);
  const [reason, setReason] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const requestId = useRef(crypto.randomUUID());
  const [now] = useState(() => Date.now());
  const one = agencies.length === 1 ? agencies[0] : null;
  const end = one?.endsAt ? +new Date(one.endsAt) : null;
  const preview = (now: number) => fmt(Math.max(now, end ?? now) + days * DAY);
  function submit() {
    start(async () => {
      const r = await offerDays(agencies.map((a) => a.id), days, reason, requestId.current);
      if (!r.ok) return setMsg({ ok: false, text: r.error });
      requestId.current = crypto.randomUUID();
      setMsg({ ok: true, text: `${days} jours offerts. L'agence voit sa nouvelle échéance.` });
      setReason('');
    });
  }
  return (
    <>
      <button type="button" className="btn btn-primary btn-sm" disabled={!agencies.length} onClick={() => { setMsg(null); setOpen(true); }}>{label}</button>
      {open && (
        <Modal
          title={label}
          onClose={() => setOpen(false)}
          footer={
            <>
              <button type="button" className="btn btn-secondary" onClick={() => setOpen(false)}>Fermer</button>
              <button type="button" className="btn btn-primary" disabled={pending || reason.trim().length < 3} onClick={submit}>{pending ? 'Enregistrement…' : `Offrir ${days} jours`}</button>
            </>
          }
        >
          <p className="muted" style={{ marginTop: 0 }}>{one ? `${one.name}${end ? ` · échéance actuelle le ${fmt(end)}` : ''}` : `${agencies.length} agences : ${agencies.map((a) => a.name).join(', ')}`}</p>
          {msg && <div className={`banner ${msg.ok ? 'ok' : 'err'}`} role="status"><span>{msg.text}</span></div>}
          <div className="field">
            <span className="lbl">Nombre de jours (1 à 365)</span>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              {[7, 14, 30].map((d) => (
                <button key={d} type="button" className={`btn btn-sm ${days === d ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setDays(d)}>+{d}</button>
              ))}
              <div className="input" style={{ width: 100 }}>
                <input className="num" type="number" min={1} max={365} aria-label="Autre durée" value={days} onChange={(e) => setDays(Math.min(365, Math.max(1, Number(e.target.value) || 1)))} />
              </div>
            </div>
          </div>
          <div className="field">
            <label htmlFor="offer-reason">Motif (obligatoire)</label>
            <textarea id="offer-reason" className="ta" maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
          </div>
          {one && <p className="muted" style={{ fontSize: 13 }}>Nouvelle échéance : <b>{preview(now)}</b> · {end && end < now ? "échéance passée : les jours partent d'aujourd'hui" : "ajoutés depuis l'échéance"} · enregistré dans le journal</p>}
        </Modal>
      )}
    </>
  );
}

/** Suspendre (motif obligatoire) ou réactiver (C-10). */
export function Suspension({ agencyId, name, suspended }: { agencyId: string; name: string; suspended: boolean }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const run = (why: string | null) =>
    start(async () => {
      const r = await setSuspension(agencyId, why);
      if (!r.ok) return setError(r.error);
      setOpen(false);
    });
  return (
    <div className="sumrow" style={{ alignItems: 'center' }}>
      <span><b>{suspended ? 'Réactiver l’agence' : 'Suspendre l’agence'}</b><span className="muted" style={{ display: 'block', fontSize: 13 }}>{suspended ? 'Rend aussitôt l’accès à l’agence.' : 'Motif obligatoire · effet immédiat'}</span></span>
      {suspended ? (
        <button type="button" className="btn btn-secondary btn-sm" disabled={pending} onClick={() => run(null)}>Réactiver</button>
      ) : (
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => setOpen(true)}>Suspendre</button>
      )}
      {open && (
        <Modal
          title={`Suspendre ${name} ?`}
          onClose={() => setOpen(false)}
          footer={
            <>
              <button type="button" className="btn btn-secondary" onClick={() => setOpen(false)}>Annuler</button>
              <button type="button" className="btn btn-danger" disabled={pending || reason.trim().length < 3} onClick={() => run(reason)}>Suspendre</button>
            </>
          }
        >
          <p className="muted" style={{ marginTop: 0 }}>L&apos;agence voit un écran qui lui demande de contacter le support ; plus aucune action n&apos;est possible. Ses données sont conservées.</p>
          {error && <div className="banner err"><span>{error}</span></div>}
          <div className="field">
            <label htmlFor="susp-reason">Motif (obligatoire)</label>
            <textarea id="susp-reason" className="ta" maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
          </div>
        </Modal>
      )}
    </div>
  );
}

export function AddNote({ agencyId }: { agencyId: string }) {
  const [text, setText] = useState('');
  const [pending, start] = useTransition();
  return (
    <div style={{ marginTop: 8 }}>
      <textarea className="ta" aria-label="Ajouter une note" placeholder="Ajouter une note…" maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} />
      <button type="button" className="btn btn-secondary btn-sm" style={{ marginTop: 8 }} disabled={pending || !text.trim()} onClick={() => start(async () => { if ((await addNote(agencyId, text)).ok) setText(''); })}>Enregistrer</button>
    </div>
  );
}
