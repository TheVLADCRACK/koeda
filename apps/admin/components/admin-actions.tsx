'use client';
import { MoreHorizontalIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useEffect, useRef, useState, useTransition } from 'react';
import { setAdminRole } from '@/lib/actions';

type Role = 'super_admin' | 'support';

/** Menu « ⋯ » d'un administrateur (C-28) : changer de rôle, retirer l'accès (confirmé). Super admin seulement. */
export function AdminMenu({ id, name, role }: { id: string; name: string; role: Role }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const click = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', click);
    return () => document.removeEventListener('mousedown', click);
  }, [open]);
  const run = (r: Role | null) =>
    start(async () => {
      setOpen(false);
      const res = await setAdminRole(id, r);
      setError(res.ok ? null : res.error);
    });
  return (
    <div ref={ref} style={{ position: 'relative', display: 'inline-block' }}>
      <button type="button" className="ibtn" aria-label={`Actions pour ${name}`} aria-expanded={open} disabled={pending} onClick={() => setOpen(!open)}><HugeiconsIcon icon={MoreHorizontalIcon} className="ico" /></button>
      {error && <div className="banner warn" style={{ position: 'absolute', right: 0, top: 40, width: 280, zIndex: 30, textAlign: 'left' }}>{error}</div>}
      {open && (
        <div className="pop" style={{ right: 0, top: 40, width: 240, zIndex: 30, textAlign: 'left' }}>
          <button type="button" className="it" onClick={() => run(role === 'super_admin' ? 'support' : 'super_admin')}>{role === 'super_admin' ? 'Passer en support' : 'Passer en super admin'}</button>
          <button type="button" className="it" style={{ color: 'var(--danger-text)' }} onClick={() => window.confirm(`Retirer l'accès de ${name} à la console ? Ses sessions sont fermées aussitôt.`) && run(null)}>Retirer l&apos;accès</button>
        </div>
      )}
    </div>
  );
}
