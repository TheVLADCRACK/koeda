'use client';
import { useTransition } from 'react';
import { setAdminRole } from '@/lib/actions';

type A = { id: string; name: string; email: string; role: 'super_admin' | 'support'; since: string };

export function AdminRow({ admin, self, canWrite }: { admin: A; self: boolean; canWrite: boolean }) {
  const [pending, start] = useTransition();
  const run = (role: A['role'] | null) => start(async () => void (await setAdminRole(admin.id, role)));
  return (
    <div className="row" style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
      <span style={{ flex: 1, minWidth: 200 }}><b>{admin.name}</b>{self && <span className="muted"> (vous)</span>}<span className="muted" style={{ display: 'block', fontSize: 12 }}>{admin.email} · depuis le {admin.since}</span></span>
      {canWrite && !self ? (
        <>
          <span className="input" style={{ width: 'auto' }}>
            <select aria-label={`Rôle de ${admin.name}`} value={admin.role} disabled={pending} onChange={(e) => run(e.target.value as A['role'])}>
              <option value="super_admin">Super admin</option>
              <option value="support">Support</option>
            </select>
          </span>
          <button type="button" className="btn btn-ghost btn-sm" disabled={pending} onClick={() => confirm(`Retirer l'accès de ${admin.name} à la console ?`) && run(null)}>Retirer</button>
        </>
      ) : (
        <span className="pill2">{admin.role === 'super_admin' ? 'Super admin' : 'Support'}</span>
      )}
    </div>
  );
}
