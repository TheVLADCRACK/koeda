'use client';

import { useState } from 'react';
import { APP_URL } from '@/lib/site';

/** Vérifie à la demande si l'application répond à nouveau. */
export function StatusCheck({ t }: { t: { check: string; statusUp: string; statusDown: string; open: string } }) {
  const [s, setS] = useState<'idle' | 'busy' | 'up' | 'down'>('idle');
  const check = async () => {
    setS('busy');
    try {
      const r = (await (await fetch('/api/app-status', { cache: 'no-store' })).json()) as { up: boolean };
      setS(r.up ? 'up' : 'down');
    } catch {
      setS('down');
    }
  };
  return (
    <div className="hero-cta" style={{ justifyContent: 'center' }} aria-live="polite">
      {s === 'up' ? (
        <><p className="banner ok">{t.statusUp}</p><a className="btn btn-primary" href={APP_URL}>{t.open}</a></>
      ) : (
        <>
          <button type="button" className="btn btn-primary" onClick={check} disabled={s === 'busy'}>{s === 'busy' ? <span className="spin" /> : null}{t.check}</button>
          {s === 'down' && <p className="banner warn" style={{ width: '100%', justifyContent: 'center' }}>{t.statusDown}</p>}
        </>
      )}
    </div>
  );
}
