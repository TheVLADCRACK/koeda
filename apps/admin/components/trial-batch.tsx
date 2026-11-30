'use client';
import { HourglassIcon, Tick02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import Link from 'next/link';
import { useRef, useState, useTransition } from 'react';
import { offerDays } from '@/lib/actions';
import { Modal, OfferDays } from './agency-actions';

type Row = { id: string; name: string; city: string; plan: 'essentiel' | 'pro' | 'business'; planLabel: string; status: string; st: string; trial: boolean; endsAt: string | null; end: string; origin: string };
const PLANTAG = { essentiel: '', pro: 'pro', business: 'biz' } as const;

/** C-12 : choisir des agences, prolonger leur essai en lot (+14, +30, durée libre) ou leur offrir des jours ; motif obligatoire. */
export function TrialBatch({ rows, canWrite }: { rows: Row[]; canWrite: boolean }) {
  const [picked, setPicked] = useState<string[]>([]);
  const chosen = rows.filter((r) => picked.includes(r.id));
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  return (
    <>
      {canWrite && picked.length > 0 && (
        <div className="selbar">
          <HugeiconsIcon icon={Tick02Icon} className="ico" />
          <b>{picked.length} agence{picked.length > 1 ? 's' : ''} choisie{picked.length > 1 ? 's' : ''}</b>
          <span className="sp" />
          <ExtendTrial agencies={chosen} onDone={() => setPicked([])} />
          <OfferDays agencies={chosen.map((r) => ({ id: r.id, name: r.name, endsAt: r.endsAt }))} />
        </div>
      )}
      <div className="card">
        <table className="tbl num sel">
          <thead><tr>{canWrite && <th aria-label="Choisir" />}<th>Agence</th><th className="hm">Formule</th><th>Statut</th><th className="hm">Fin</th><th className="hm">Origine</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                {canWrite && (
                  <td>
                    <button type="button" role="checkbox" aria-checked={picked.includes(r.id)} aria-label={`Choisir ${r.name}`} className={`box${picked.includes(r.id) ? ' on' : ''}`} style={{ cursor: 'pointer', padding: 0 }} onClick={() => toggle(r.id)}>
                      {picked.includes(r.id) && <HugeiconsIcon icon={Tick02Icon} className="ico ic-box" />}
                    </button>
                  </td>
                )}
                <td><Link href={`/agencies/${r.id}?tab=subscription`}><b>{r.name}</b></Link><div className="muted" style={{ fontSize: 12 }}>{r.city}</div></td>
                <td className="hm"><span className={`plantag ${PLANTAG[r.plan]}`}>{r.planLabel}</span></td>
                <td><span className={`st ${r.st}`}>{r.status}</span></td>
                <td className="hm">{r.end}</td>
                <td className="hm">{r.origin}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

/** « Prolonger l'essai » en lot (C-12) : refusé pour une agence déjà abonnée (« Offrir des jours » à la place). */
function ExtendTrial({ agencies, onDone }: { agencies: Row[]; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [days, setDays] = useState(14);
  const [free, setFree] = useState(false);
  const [reason, setReason] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const requestId = useRef(crypto.randomUUID());
  const paid = agencies.filter((a) => !a.trial);
  const n = agencies.length;
  return (
    <>
      <button type="button" className="btn btn-primary btn-sm" onClick={() => (setMsg(null), setOpen(true))}><HugeiconsIcon icon={HourglassIcon} className="ico" />Prolonger l&apos;essai</button>
      {open && (
        <Modal
          title={`Prolonger l'essai de ${n} agence${n > 1 ? 's' : ''}`}
          icon={HourglassIcon}
          tone="violet"
          width={460}
          onClose={() => setOpen(false)}
          footer={
            <>
              <button type="button" className="btn btn-secondary" onClick={() => setOpen(false)}>{msg?.ok ? 'Fermer' : 'Annuler'}</button>
              {!msg?.ok && (
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={pending || paid.length > 0 || reason.trim().length < 3}
                  onClick={() =>
                    start(async () => {
                      const r = await offerDays(agencies.map((a) => a.id), days, reason, requestId.current);
                      if (!r.ok) return setMsg({ ok: false, text: r.error });
                      requestId.current = crypto.randomUUID();
                      setMsg({ ok: true, text: `Essai prolongé de ${days} jours pour ${n} agence${n > 1 ? 's' : ''}. ${n > 1 ? 'Elles voient' : 'Elle voit'} leur nouvelle date de fin.` });
                      onDone();
                    })
                  }
                >
                  {pending ? <><span className="spin" />Enregistrement…</> : 'Prolonger'}
                </button>
              )}
            </>
          }
        >
          {msg && <div className={`banner ${msg.ok ? 'ok' : 'err'}`} role="status" style={{ marginTop: 12 }}>{msg.ok && <HugeiconsIcon icon={Tick02Icon} className="ico ic-in" />} {msg.text}</div>}
          {paid.length > 0 && <div className="banner warn" style={{ marginTop: 12 }}>{paid.map((a) => a.name).join(', ')} {paid.length > 1 ? 'sont déjà abonnées' : 'est déjà abonnée'} : utilisez « Offrir des jours ».</div>}
          <div className="obj">{agencies.map((a) => `${a.name} (fin le ${a.end})`).join(' · ')}</div>
          <div className="lbl">Durée</div>
          <div className="reasons" role="radiogroup" aria-label="Durée">
            {[14, 30].map((d) => (
              <button key={d} type="button" role="radio" aria-checked={!free && days === d} className={!free && days === d ? 'on3' : undefined} onClick={() => (setFree(false), setDays(d))}>+{d} jours</button>
            ))}
            <button type="button" role="radio" aria-checked={free} className={free ? 'on3' : undefined} onClick={() => setFree(true)}>Durée libre</button>
          </div>
          {free && <div className="input num" style={{ marginBottom: 12 }}><input type="number" min={1} max={365} aria-label="Nombre de jours" value={days} onChange={(e) => setDays(Math.min(365, Math.max(1, Number(e.target.value) || 1)))} /></div>}
          <div className="lbl" style={{ marginTop: 6 }}>Motif <span className="muted">(obligatoire)</span></div>
          <textarea className="ta" aria-label="Motif" maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
        </Modal>
      )}
    </>
  );
}
