'use client';
import { Refresh01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useState, useTransition } from 'react';
import { recheckPayments, setPaymentRouting } from '@/lib/actions';

const MODES = { auto: 'Automatique', kpay: 'KPay seulement', saspay: 'SasPay seulement' } as const;

/** Aiguillage KPay / SasPay (C-14, ajout du 30/11) : super admin seulement. */
export function RoutingMode({ mode, canWrite }: { mode: keyof typeof MODES; canWrite: boolean }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      <div className="seg2" role="radiogroup" aria-label="Aiguillage des paiements">
        {(Object.keys(MODES) as (keyof typeof MODES)[]).map((m) => (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={m === mode}
            className={m === mode ? 'on2' : undefined}
            disabled={!canWrite || pending}
            onClick={() => m !== mode && start(async () => { const r = await setPaymentRouting(m); setError(r.ok ? null : r.error); })}
          >
            {MODES[m]}
          </button>
        ))}
      </div>
      {error && <div className="banner err" style={{ marginTop: 8 }}>{error}</div>}
    </>
  );
}

export function RestoreKpay() {
  const [pending, start] = useTransition();
  return <button type="button" className="btn btn-secondary btn-sm" disabled={pending} onClick={() => start(async () => void (await setPaymentRouting('restore')))}>Rétablir KPay</button>;
}

/** « Vérifier maintenant » (tous) ou « Relire » (un paiement) : le worker relit chez le prestataire. */
export function Recheck({ id, primary }: { id?: string; primary?: boolean }) {
  const [pending, start] = useTransition();
  const [sent, setSent] = useState(false);
  return (
    <button
      type="button"
      className={`btn ${primary ? 'btn-primary' : 'btn-secondary'} btn-sm`}
      disabled={pending || sent}
      onClick={() => start(async () => { const r = await recheckPayments(id); setSent(r.ok); setTimeout(() => setSent(false), 8000); })}
    >
      {primary && <HugeiconsIcon icon={Refresh01Icon} className="ico" />}
      {sent ? 'Demandé' : primary ? 'Vérifier maintenant' : 'Relire'}
    </button>
  );
}
