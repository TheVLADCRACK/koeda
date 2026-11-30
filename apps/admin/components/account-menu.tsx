'use client';
import { Briefcase01Icon, Logout02Icon, MoreHorizontalIcon, Tick02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import Link from 'next/link';
import { useEffect, useRef, useState, useTransition } from 'react';
import { revokeSessions } from '@/lib/actions';
import { Modal } from './agency-actions';

/** Menu « ⋯ » d'un compte (C-11) : couper ses sessions (confirmé, journalisé), ouvrir la fiche de l'agence. */
export function AccountMenu({ kind, id, name, agencyId, canRevoke }: { kind: 'user' | 'driver'; id: string; name: string; agencyId: string | null; canRevoke: boolean }) {
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const click = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', click);
    return () => document.removeEventListener('mousedown', click);
  }, [open]);
  return (
    <div ref={ref} style={{ position: 'relative', display: 'inline-block' }}>
      <button type="button" className="ibtn" aria-label={`Actions pour ${name}`} aria-expanded={open} onClick={() => setOpen(!open)}><HugeiconsIcon icon={MoreHorizontalIcon} className="ico" /></button>
      {open && (
        <div className="pop" style={{ right: 0, top: 40, width: 290, zIndex: 30, textAlign: 'left' }}>
          {canRevoke && <button type="button" className="it" onClick={() => (setOpen(false), setDone(null), setConfirm(true))}><HugeiconsIcon icon={Logout02Icon} className="ico" />Déconnecter toutes ses sessions</button>}
          {agencyId && <Link className="it" href={`/agencies/${agencyId}`}><HugeiconsIcon icon={Briefcase01Icon} className="ico" />Ouvrir la fiche de l&apos;agence</Link>}
        </div>
      )}
      {confirm && (
        <Modal
          title={`Déconnecter ${name} ?`}
          icon={Logout02Icon}
          tone="danger"
          sub="Toutes ses sessions sont fermées tout de suite ; il devra se reconnecter. Action journalisée."
          onClose={() => setConfirm(false)}
          footer={
            <>
              <button type="button" className="btn btn-secondary" onClick={() => setConfirm(false)}>{done ? 'Fermer' : 'Annuler'}</button>
              {!done && (
                <button type="button" className="btn btn-danger" disabled={pending} onClick={() => start(async () => { const r = await revokeSessions(kind, id); setDone(r.ok ? `${r.n} session${r.n > 1 ? 's' : ''} de ${name} fermée${r.n > 1 ? 's' : ''}. Action journalisée.` : r.error); })}>
                  Déconnecter
                </button>
              )}
            </>
          }
        >
          {done && <div className="banner ok" role="status" style={{ marginTop: 12 }}><HugeiconsIcon icon={Tick02Icon} className="ico ic-in" /> {done}</div>}
        </Modal>
      )}
    </div>
  );
}
