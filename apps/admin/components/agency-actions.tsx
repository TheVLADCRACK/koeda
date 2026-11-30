'use client';
import { Add01Icon, BubbleChatIcon, PauseIcon, Tick02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { useEffect, useRef, useState, useTransition } from 'react';
import { addNote, offerDays, setSuspension } from '@/lib/actions';
import { startConversation } from '@/lib/support';

const DAY = 86_400_000;
const fmt = (ms: number) => new Intl.DateTimeFormat('fr', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(ms));

/** Fenêtre de la maquette (C-08, C-10) : halo d'icône, titre centré, fond flouté, Échap pour fermer. */
export function Modal({ title, sub, icon, tone = 'accent', onClose, children, footer, width = 440 }: { title: string; sub?: React.ReactNode; icon?: IconSvgElement; tone?: 'accent' | 'danger' | 'violet'; onClose: () => void; children: React.ReactNode; footer: React.ReactNode; width?: number }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  return (
    <dialog ref={ref} className="dlg cdlg" style={{ width }} aria-labelledby="dlg-title" onClose={onClose}>
      {icon && <div className="halo" style={{ background: `var(--${tone}-soft)`, color: tone === 'violet' ? 'var(--violet-text)' : `var(--${tone})` }}><HugeiconsIcon icon={icon} className="ico" /></div>}
      <h3 id="dlg-title">{title}</h3>
      {sub && <p className="muted" style={{ textAlign: 'center', margin: 0, fontSize: 13 }}>{sub}</p>}
      {children}
      <div className="ft">{footer}</div>
    </dialog>
  );
}

/** Puces de choix (motifs, durées) au style « reasons » de la maquette. */
function Reasons<T extends string | number>({ items, value, onPick, label }: { items: { value: T; label: string }[]; value: T | null; onPick: (v: T) => void; label: string }) {
  return (
    <div className="reasons" role="radiogroup" aria-label={label}>
      {items.map((x) => (
        <button key={String(x.value)} type="button" role="radio" aria-checked={value === x.value} className={value === x.value ? 'on3' : undefined} onClick={() => onPick(x.value)}>{x.label}</button>
      ))}
    </div>
  );
}

/** Offrir des jours / prolonger l'essai (C-08, C-12) : 1 à 365 jours, motif obligatoire, double clic sans effet. */
export function OfferDays({ agencies, label = 'Offrir des jours', primary }: { agencies: { id: string; name: string; endsAt: string | null }[]; label?: string; primary?: boolean }) {
  const [open, setOpen] = useState(false);
  const [days, setDays] = useState(14);
  const [other, setOther] = useState(false);
  const [reason, setReason] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const requestId = useRef(crypto.randomUUID());
  const [now] = useState(() => Date.now());
  const one = agencies.length === 1 ? agencies[0] : null;
  const end = one?.endsAt ? +new Date(one.endsAt) : null;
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
      <button type="button" className={`btn ${primary ? 'btn-primary' : 'btn-secondary'} btn-sm`} disabled={!agencies.length} onClick={() => { setMsg(null); setOpen(true); }}>
        <HugeiconsIcon icon={Add01Icon} className="ico" />{label}
      </button>
      {open && (
        <Modal
          title={label}
          icon={Add01Icon}
          width={460}
          sub={one ? `${one.name}${end ? ` · échéance actuelle le ${fmt(end).replace(/ \d{4}$/, '')}` : ''}` : `${agencies.length} agences : ${agencies.map((a) => a.name).join(', ')}`}
          onClose={() => setOpen(false)}
          footer={
            <>
              <button type="button" className="btn btn-secondary" onClick={() => setOpen(false)}>{msg?.ok ? 'Fermer' : 'Annuler'}</button>
              <button type="button" className="btn btn-primary" disabled={pending || reason.trim().length < 3} onClick={submit}>{pending ? <><span className="spin" />Enregistrement…</> : `Offrir ${days} jours`}</button>
            </>
          }
        >
          {msg && <div className={`banner ${msg.ok ? 'ok' : 'err'}`} role="status" style={{ marginTop: 12 }}>{msg.ok && <HugeiconsIcon icon={Tick02Icon} className="ico ic-in" />} {msg.text}</div>}
          <div className="lbl" style={{ marginTop: 14 }}>Nombre de jours <span className="muted">(1 à 365)</span></div>
          <Reasons label="Nombre de jours" value={other ? 0 : days} onPick={(v) => (v ? (setOther(false), setDays(v)) : setOther(true))} items={[{ value: 7, label: '+7' }, { value: 14, label: '+14' }, { value: 30, label: '+30' }, { value: 0, label: 'Autre' }]} />
          <div className="input num"><input type="number" min={1} max={365} aria-label="Nombre de jours" value={days} onChange={(e) => (setOther(true), setDays(Math.min(365, Math.max(1, Number(e.target.value) || 1))))} /></div>
          <div className="lbl" style={{ marginTop: 12 }}>Motif <span className="muted">(obligatoire)</span></div>
          <textarea className="ta" aria-label="Motif" maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
          {one && (
            <div className="obj num">
              {end && end < now ? <>Échéance passée le {fmt(end)} : les jours partent d&apos;<b>aujourd&apos;hui</b>.</> : <>Nouvelle échéance : <b>{fmt(Math.max(now, end ?? now) + days * DAY)}</b></>}
              <div className="muted">Ajoutés depuis l&apos;échéance · enregistré dans le journal</div>
            </div>
          )}
        </Modal>
      )}
    </>
  );
}

const MOTIFS = ['Fraude suspectée', "Demande de l'agence", 'Incident de sécurité', 'Autre'];

/** Suspendre (motif obligatoire) ou réactiver (C-10). */
export function Suspension({ agencyId, name, suspended, inline }: { agencyId: string; name: string; suspended: boolean; inline?: boolean }) {
  const [open, setOpen] = useState(false);
  const [motif, setMotif] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const why = [motif && motif !== 'Autre' ? motif : null, reason.trim() || null].filter(Boolean).join(' : ');
  const run = (w: string | null) =>
    start(async () => {
      const r = await setSuspension(agencyId, w);
      if (!r.ok) return setError(r.error);
      setOpen(false);
    });
  if (suspended)
    return inline ? (
      <button type="button" className="link" style={{ border: 0, background: 'none', padding: 0, font: 'inherit', cursor: 'pointer' }} disabled={pending} onClick={() => run(null)}>Réactiver</button>
    ) : (
      <button type="button" className="btn btn-secondary btn-sm" disabled={pending} onClick={() => run(null)}>Réactiver</button>
    );
  return (
    <>
      <button type="button" className="btn btn-secondary btn-sm" onClick={() => setOpen(true)}>Suspendre</button>
      {open && (
        <Modal
          title={`Suspendre ${name} ?`}
          icon={PauseIcon}
          tone="danger"
          sub="L'agence voit un écran qui explique la suspension et comment nous joindre. Rien n'est effacé."
          onClose={() => setOpen(false)}
          footer={
            <>
              <button type="button" className="btn btn-secondary" onClick={() => setOpen(false)}>Annuler</button>
              <button type="button" className="btn btn-danger" disabled={pending || why.length < 3} onClick={() => run(why)}>Suspendre</button>
            </>
          }
        >
          {error && <div className="banner err" style={{ marginTop: 12 }}>{error}</div>}
          <div className="lbl" style={{ marginTop: 14 }}>Motif</div>
          <Reasons label="Motif" value={motif} onPick={setMotif} items={MOTIFS.map((m) => ({ value: m, label: m }))} />
          <textarea className="ta" aria-label="Précisions" placeholder={motif === 'Autre' ? 'Motif (obligatoire)' : 'Précisions (facultatif)'} maxLength={280} value={reason} onChange={(e) => setReason(e.target.value)} />
          <div className="obj">Les livreurs gardent leurs commandes déjà lancées et peuvent les terminer.</div>
        </Modal>
      )}
    </>
  );
}

/** Notes internes (C-06) : invisibles de l'agence. */
export function AddNote({ agencyId }: { agencyId: string }) {
  const [text, setText] = useState('');
  const [pending, start] = useTransition();
  return (
    <>
      <textarea className="ta" style={{ minHeight: 64 }} aria-label="Ajouter une note" placeholder="Ajouter une note…" maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} />
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}>
        <button type="button" className="btn btn-primary btn-sm" disabled={pending || !text.trim()} onClick={() => start(async () => { if ((await addNote(agencyId, text)).ok) setText(''); })}>Enregistrer</button>
      </div>
    </>
  );
}

/** « Écrire à l'agence » (C-09) : ouvre une conversation dans le chat de support de l'agence. */
export function WriteToAgency({ agencyId, name }: { agencyId: string; name: string }) {
  const [open, setOpen] = useState(false);
  const [body, setBody] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const requestId = useRef(crypto.randomUUID());
  return (
    <>
      <button type="button" className="btn btn-secondary btn-sm" onClick={() => setOpen(true)}><HugeiconsIcon icon={BubbleChatIcon} className="ico" />Écrire à l&apos;agence</button>
      {open && (
        <Modal
          title="Écrire à l'agence"
          icon={BubbleChatIcon}
          sub={`${name} · le message arrive dans son chat de support`}
          onClose={() => setOpen(false)}
          footer={
            <>
              <button type="button" className="btn btn-secondary" onClick={() => setOpen(false)}>Annuler</button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={pending || !body.trim()}
                onClick={() =>
                  start(async () => {
                    const r = await startConversation(agencyId, body, requestId.current);
                    if (!r.ok) return setError(r.error);
                    requestId.current = crypto.randomUUID();
                    setBody('');
                    setOpen(false);
                  })
                }
              >
                Envoyer
              </button>
            </>
          }
        >
          {error && <div className="banner err" style={{ marginTop: 12 }}>{error}</div>}
          <textarea className="ta" style={{ marginTop: 14 }} aria-label="Message" maxLength={4000} value={body} onChange={(e) => setBody(e.target.value)} />
        </Modal>
      )}
    </>
  );
}
