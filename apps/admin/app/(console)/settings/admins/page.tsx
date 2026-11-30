import { SquareLock02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { schema } from '@koeda/db';
import { asc, sql } from 'drizzle-orm';
import { AdminMenu } from '@/components/admin-actions';
import { getDb } from '@/lib/db';
import { requireAdmin } from '@/lib/guard';

const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('');
function when(d: Date | null) {
  if (!d) return '—';
  const m = Math.round((Date.now() - +new Date(d)) / 60_000);
  if (m < 60) return `il y a ${Math.max(1, m)} min`;
  const hm = new Intl.DateTimeFormat('fr', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Douala' }).format(new Date(d)).replace(':', ' h ');
  return m < 1440 ? `aujourd'hui ${hm}` : m < 2880 ? `hier ${hm}` : `il y a ${Math.round(m / 1440)} jours`;
}

/** C-28 : administrateurs et rôles ; inviter, changer de rôle, retirer : super admin seulement, journalisé. */
export default async function Admins() {
  const me = await requireAdmin();
  const u = schema.adminUser;
  const s = schema.adminSession;
  const rows = await getDb()
    .db.select({ id: u.id, name: u.name, email: u.email, role: u.role, last: sql<Date | null>`(select max(${s.updatedAt}) from ${s} where ${s.userId} = ${u.id})` })
    .from(u)
    .orderBy(asc(u.name));
  const isSuper = me.role === 'super_admin';
  return (
    <>
      <div className="sec">
        <h3>Administrateurs</h3>
        <div className="sd" style={{ marginBottom: 0 }}>Super admin : tout. Support : lecture seule et réponses au support. Pour inviter : <code>npm run admin:create</code> (l&apos;invitation par e-mail arrive avec l&apos;envoi d&apos;e-mails).</div>
      </div>
      <div className="card">
        <table className="tbl num">
          <thead><tr><th>Nom</th><th>Rôle</th><th className="hm">Dernière connexion</th><th className="r" aria-label="Actions" /></tr></thead>
          <tbody>
            {rows.map((a) => (
              <tr key={a.id}>
                <td><div className="cellag"><span className="avatar">{initials(a.name)}</span><div><b>{a.name}</b><div className="muted" style={{ fontSize: 12 }}>{a.email}{a.id === me.id ? ' · vous' : ''}</div></div></div></td>
                <td><span className={`st ${a.role === 'super_admin' ? 'cours' : 'ann'}`}>{a.role === 'super_admin' ? 'Super admin' : 'Support'}</span></td>
                <td className="hm">{when(a.last)}</td>
                <td className="r">{isSuper && a.id !== me.id && <AdminMenu id={a.id} name={a.name} role={a.role as 'super_admin' | 'support'} />}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="sec" style={{ marginTop: 16 }}>
        <h3>Sécurité</h3>
        <div className="sd">Valable pour tous les administrateurs.</div>
        <div className="rowx"><div className="grow">Code par e-mail à chaque connexion</div><span className="pill2"><HugeiconsIcon icon={SquareLock02Icon} className="ico ic-in" /> toujours actif</span></div>
        <div className="rowx"><div className="grow">Session fermée après</div><div className="input num" style={{ width: 120 }}>12 heures</div></div>
      </div>
    </>
  );
}
