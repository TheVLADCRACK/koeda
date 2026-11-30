'use client';

import { useRef, useState, useTransition } from 'react';

/** Bouton d'action destructive : confirmation dans une boîte de dialogue native (focus et Échap gérés par le navigateur). */
export function Confirm({ label, title, body, confirm = 'Supprimer', action, className = 'btn btn-secondary btn-xs' }: { label: string; title: string; body: string; confirm?: string; action: () => Promise<unknown>; className?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [pending, start] = useTransition();
  const [err, setErr] = useState('');
  return (
    <>
      <button type="button" className={className} onClick={() => ref.current?.showModal()}>{label}</button>
      <dialog ref={ref} className="dlg">
        <h2>{title}</h2>
        <p className="muted">{body}</p>
        {err && <p className="banner err">{err}</p>}
        <div className="dlg-acts">
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => ref.current?.close()}>Annuler</button>
          <button type="button" className="btn btn-danger btn-sm" disabled={pending} onClick={() => start(async () => {
            try {
              await action();
              ref.current?.close();
            } catch (e) {
              if ((e as { digest?: string }).digest?.startsWith('NEXT_REDIRECT')) throw e;
              setErr("L'action n'a pas abouti. Réessayez.");
            }
          })}>{pending ? <span className="spin" /> : null}{confirm}</button>
        </div>
      </dialog>
    </>
  );
}
