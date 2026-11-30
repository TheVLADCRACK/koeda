'use client';

import { useActionState, type ReactNode } from 'react';

type R = { ok?: string; error?: string };

/** Formulaire d'action serveur avec message de résultat et bouton désactivé pendant l'envoi (pas de double envoi). */
export function ActionForm({ action, children, submit = 'Enregistrer', className = 'form-grid' }: { action: (s: R, f: FormData) => Promise<R>; children: ReactNode; submit?: string; className?: string }) {
  const [s, act, pending] = useActionState(action, {});
  return (
    <form action={act} className={className}>
      {s.error && <p className="banner err" role="alert">{s.error}</p>}
      {s.ok && <p className="banner ok" role="status">{s.ok}</p>}
      {children}
      <div><button className="btn btn-primary btn-sm" type="submit" disabled={pending}>{pending ? <span className="spin" /> : null}{submit}</button></div>
    </form>
  );
}

/** Bouton qui appelle une action sans formulaire (ex. tester une intégration). */
export function ActionButton({ action, label, className = 'btn btn-secondary btn-xs' }: { action: () => Promise<R>; label: string; className?: string }) {
  const [s, act, pending] = useActionState(async () => action(), {});
  return (
    <form action={act} style={{ display: 'inline-grid', gap: 6 }}>
      <button className={className} type="submit" disabled={pending}>{pending ? <span className="spin" /> : null}{label}</button>
      {s.error && <span className="help err">{s.error}</span>}
      {s.ok && <span className="help" style={{ color: 'var(--success-text)' }}>{s.ok}</span>}
    </form>
  );
}
