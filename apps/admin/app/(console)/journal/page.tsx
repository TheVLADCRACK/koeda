import { schema } from '@koeda/db';
import { desc, eq } from 'drizzle-orm';
import Link from 'next/link';
import { getDb } from '@/lib/db';
import { dateTime } from '@/lib/format';
import { requireAdmin } from '@/lib/guard';

const LABEL: Record<string, string> = {
  'admin.created': 'Administrateur créé',
  'admin.login': 'Connexion',
  'admin.role': 'Rôle modifié',
  'admin.removed': 'Administrateur retiré',
  'agency.days_offered': 'Jours offerts',
  'agency.suspended': 'Agence suspendue',
  'agency.reactivated': 'Agence réactivée',
  'maintenance.started': 'Maintenance activée',
  'maintenance.ended': 'Maintenance rétablie',
  'price.changed': 'Prix modifié',
  'error.status': "Statut d'erreur",
};

/** C-23 : chaque action de la console, avec son auteur réel ; personne ne peut le modifier (super admins). */
export default async function Journal({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  const { kind } = await searchParams;
  await requireAdmin('super');
  const { db } = getDb();
  const l = schema.adminAudit;
  const rows = await db
    .select({ id: l.id, at: l.createdAt, actor: l.actorName, kind: l.kind, data: l.data, agencyId: l.agencyId, agency: schema.agencies.name })
    .from(l)
    .leftJoin(schema.agencies, eq(schema.agencies.id, l.agencyId))
    .where(kind ? eq(l.kind, kind) : undefined)
    .orderBy(desc(l.createdAt))
    .limit(200);
  return (
    <>
      <div className="pgh">
        <div>
          <div className="crumb">Plateforme</div>
          <h1>Journal des actions</h1>
          <p className="sub">Chaque action de la console, avec son auteur réel. Personne ne peut le modifier.</p>
        </div>
      </div>
      <div className="toolbar" style={{ flexWrap: 'wrap' }}>
        <Link className={`btn btn-sm ${!kind ? 'btn-primary' : 'btn-secondary'}`} href="/journal">Tout</Link>
        {Object.entries(LABEL).map(([k, v]) => (
          <Link key={k} className={`btn btn-sm ${kind === k ? 'btn-primary' : 'btn-secondary'}`} href={`/journal?kind=${k}`}>{v}</Link>
        ))}
      </div>
      <section className="card" style={{ overflowX: 'auto' }}>
        <table className="tbl num">
          <thead><tr><th>Date</th><th>Auteur</th><th>Action</th><th>Cible</th><th>Détail</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{dateTime(r.at)}</td>
                <td>{r.actor}</td>
                <td>{LABEL[r.kind] ?? r.kind}</td>
                <td>{r.agencyId ? <Link className="link" href={`/agencies/${r.agencyId}`}>{r.agency ?? 'Agence supprimée'}</Link> : '—'}</td>
                <td className="muted" style={{ fontSize: 12 }}>{Object.entries(r.data as object).map(([k, v]) => `${k} : ${String(v)}`).join(' · ')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
