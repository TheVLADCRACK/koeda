'use client';
import { Logout03Icon, Search01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { authClient } from '@/lib/auth-client';
import { searchAction } from '@/lib/search-action';

type Results = Awaited<ReturnType<typeof searchAction>>;

/** Recherche globale (C-04) : ⌘K / Ctrl+K, côté serveur après 2 caractères, avec un délai de frappe. */
export function Search() {
  const [q, setQ] = useState('');
  const [r, setR] = useState<Results | null>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        input.current?.focus();
      }
      if (e.key === 'Escape') setQ('');
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
  useEffect(() => {
    if (q.trim().length < 2) return;
    const t = setTimeout(() => void searchAction(q.trim()).then(setR), 250);
    return () => clearTimeout(t);
  }, [q]);
  const show = q.trim().length >= 2 && r;
  const empty = show && !r.agencies.length && !r.accounts.length && !r.payments.length && !r.errors.length;
  return (
    <div style={{ position: 'relative', flex: '0 1 420px' }}>
      <div className="input srch">
        <HugeiconsIcon icon={Search01Icon} className="ico" style={{ color: 'var(--text-muted)' }} />
        <input ref={input} type="search" aria-label="Recherche" placeholder="Agence, e-mail, téléphone, référence…" value={q} maxLength={80} onChange={(e) => setQ(e.target.value)} />
        <kbd className="muted" style={{ fontSize: 12 }}>⌘K</kbd>
      </div>
      {show && (
        <div className="card" style={{ position: 'absolute', top: 44, left: 0, right: 0, zIndex: 20, padding: 8, maxHeight: 420, overflowY: 'auto' }} onClick={() => setQ('')}>
          {empty && <p className="muted" style={{ padding: 8 }}>Aucun résultat pour « {q} ». Essayez un e-mail, un téléphone ou une référence KPay.</p>}
          {r.agencies.map((a) => <Link key={a.id} className="nav" href={`/agencies/${a.id}`}><b>{a.name}</b>&nbsp;<span className="muted">{a.city}</span></Link>)}
          {r.accounts.map((a, i) => <Link key={i} className="nav" href={a.agencyId ? `/agencies/${a.agencyId}` : '#'}>{a.name}&nbsp;<span className="muted">{a.email} {a.phone ?? ''}</span></Link>)}
          {r.payments.map((p, i) => <Link key={i} className="nav" href={`/agencies/${p.agencyId}?tab=payments`}>{p.invoice ?? p.ref}&nbsp;<span className="muted num">{p.amount}</span></Link>)}
          {r.errors.map((e) => <Link key={e.code} className="nav" href={`/monitoring?code=${e.code}`}><b>{e.code}</b>&nbsp;<span className="muted">{e.message}</span></Link>)}
        </div>
      )}
    </div>
  );
}

export function SignOut() {
  const router = useRouter();
  return (
    <button type="button" className="nav" onClick={() => void authClient.signOut().then(() => router.replace('/login'))}>
      <HugeiconsIcon icon={Logout03Icon} className="ico" />
      Se déconnecter
    </button>
  );
}
