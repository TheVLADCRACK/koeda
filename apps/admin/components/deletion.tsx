'use client';
import { Delete02Icon, Tick02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useRouter } from 'next/navigation';
import { useRef, useState, useTransition } from 'react';
import { cancelDeletion, confirmDeletion, requestDeletion, resendDeletionCode } from '@/lib/deletion';
import { Modal } from './agency-actions';

const STEPS = [
  ['Demande', 'motif, export proposé'],
  ['Nom tapé', 'confirmation'],
  ['Code e-mail', 'nouveau code'],
  ['Délai de 7 jours', 'annulable'],
] as const;

/** Les quatre étapes de la suppression (C-22). */
function Steps({ at }: { at: number }) {
  return (
    <div className="dsteps">
      {STEPS.map(([b, s], i) => (
        <div key={b} className={`sp2${i < at ? ' done' : i === at ? ' cur' : ''}`}>
          <i>{i < at ? <HugeiconsIcon icon={Tick02Icon} className="ico" style={{ width: 13, height: 13 }} /> : i + 1}</i>
          <b>{b}</b>
          <span>{s}</span>
        </div>
      ))}
    </div>
  );
}

/** Suppression définitive (C-22) : motif, nom exact, code e-mail, puis 7 jours annulables. Super admin seulement. */
export function DeletionDialog({ agency, pending: open0, email, startAt = 0, requestId: rid0 = null }: { agency: { id: string; name: string }; pending?: boolean; email: string; startAt?: number; requestId?: string | null }) {
  const router = useRouter();
  const [open, setOpen] = useState(!!open0);
  const [step, setStep] = useState(startAt);
  const [reason, setReason] = useState('');
  const [typed, setTyped] = useState('');
  const [code, setCode] = useState('');
  const [id, setId] = useState<string | null>(rid0);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const requestId = useRef(crypto.randomUUID());
  const codeRef = useRef<HTMLInputElement>(null);
  const close = () => (setOpen(false), router.replace('/deletions'));
  const next = () =>
    start(async () => {
      setError(null);
      if (step === 0) return setStep(1);
      if (step === 1) {
        const r = await requestDeletion(agency.id, reason, typed, requestId.current);
        if (!r.ok) return setError(r.error);
        setId(r.id ?? null);
        return setStep(2);
      }
      if (step === 2 && id) {
        const r = await confirmDeletion(id, code);
        if (!r.ok) return (setError(r.error), setCode(''));
        setStep(3);
        router.refresh();
      }
    });
  if (!open) return <button type="button" className="btn btn-alert btn-sm" onClick={() => setOpen(true)}>{startAt === 2 ? 'Saisir le code' : 'Demander'}</button>;
  return (
    <Modal
      title={`Supprimer définitivement ${agency.name}`}
      icon={Delete02Icon}
      tone="danger"
      width={520}
      onClose={close}
      footer={
        step === 3 ? (
          <button type="button" className="btn btn-secondary" onClick={close}>Fermer</button>
        ) : (
          <>
            <button type="button" className="btn btn-secondary" onClick={close}>Annuler</button>
            <button type="button" className="btn btn-danger" disabled={busy || (step === 0 && reason.trim().length < 3) || (step === 1 && typed.trim() !== agency.name) || (step === 2 && code.length !== 6)} onClick={next}>
              {busy ? <><span className="spin" />Vérification…</> : step === 2 ? 'Programmer la suppression' : 'Continuer'}
            </button>
          </>
        )
      }
    >
      <Steps at={step} />
      {error && <div className="banner err" style={{ marginTop: 12 }}>{error}</div>}
      {step === 0 && (
        <>
          <div className="lbl" style={{ marginTop: 14 }}>Motif <span className="muted">(obligatoire)</span></div>
          <textarea className="ta" aria-label="Motif" placeholder="Ex. demande écrite du propriétaire le 18 nov." maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
          <p className="muted" style={{ fontSize: 13, margin: '8px 0 0' }}>Proposez d&apos;abord l&apos;export de ses données (fiche de l&apos;agence › Actions). L&apos;agence est suspendue dès la demande.</p>
        </>
      )}
      {step === 1 && (
        <>
          <div className="lbl" style={{ marginTop: 14 }}>Tapez <b>{agency.name}</b> pour continuer</div>
          <div className="input"><input aria-label="Nom de l'agence" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} /></div>
        </>
      )}
      {step === 2 && (
        <>
          <p className="muted" style={{ fontSize: 13, textAlign: 'center', margin: '12px 0 8px' }}>Code envoyé à {email}</p>
          <div className="otp num" style={{ justifyContent: 'center', position: 'relative' }} onClick={() => codeRef.current?.focus()}>
            {Array.from({ length: 6 }, (_, i) => <span key={i} className={i === code.length ? 'cur' : undefined}>{code[i] ?? ''}</span>)}
            <input ref={codeRef} aria-label="Code reçu" inputMode="numeric" autoComplete="one-time-code" autoFocus value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} style={{ position: 'absolute', inset: 0, opacity: 0, width: '100%' }} />
          </div>
          <p className="legal" style={{ marginTop: 10 }}>Pas reçu ? <button type="button" className="link" style={{ border: 0, background: 'none', padding: 0, font: 'inherit', cursor: 'pointer' }} onClick={() => id && void resendDeletionCode(id)}>Renvoyer le code</button></p>
        </>
      )}
      {step === 3 && <div className="banner ok" style={{ marginTop: 12 }}><HugeiconsIcon icon={Tick02Icon} className="ico ic-in" /> Suppression programmée dans 7 jours. Elle reste annulable jusque-là.</div>}
      <div className="obj">
        <b>Supprimé</b> : agence, utilisateurs, livreurs, fiches partenaires, commandes, clients finaux, stock, relevés, caisses, fichiers, sessions.<br />
        <b>Conservé</b> : paiements et factures, commissions, journal d&apos;audit sans données personnelles.
      </div>
    </Modal>
  );
}

/** « Annuler » une suppression programmée (C-22), confirmé. */
export function CancelDeletion({ id, name }: { id: string; name: string }) {
  const [busy, start] = useTransition();
  return (
    <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => window.confirm(`Annuler la suppression de ${name} ? L'agence est réactivée, intacte.`) && start(async () => void (await cancelDeletion(id)))}>
      Annuler
    </button>
  );
}
