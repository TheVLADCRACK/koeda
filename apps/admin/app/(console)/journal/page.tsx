import { Calendar03Icon } from '@hugeicons/core-free-icons';
import { schema } from '@koeda/db';
import { and, desc, eq, gte } from 'drizzle-orm';
import Link from 'next/link';
import { ChipSelect } from '@/components/chip-select';
import { CsvExport } from '@/components/csv-export';
import { getDb } from '@/lib/db';
import { date } from '@/lib/format';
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
  'maintenance.scheduled': 'Maintenance programmée',
  'maintenance.ended': 'Maintenance rétablie',
  'price.changed': 'Prix modifié',
  'error.status': "Statut d'erreur",
  'sessions.revoked': 'Sessions coupées',
  'support.started': 'Conversation ouverte',
  export: 'Export CSV',
  'deletion.requested': 'Suppression demandée',
  'deletion.scheduled': 'Suppression programmée',
  'deletion.cancelled': 'Suppression annulée',
  'announcement.sent': 'Message envoyé aux agences',
  'announcement.stopped': 'Message arrêté',
};
const WHAT: Record<string, string> = { agencies: 'Agences', accounts: 'Comptes', payments: 'Paiements', journal: 'Journal' };
const SCOPE: Record<string, string> = { platform: 'Toute la plateforme', payments: 'Paiements (KPay)', backoffice: 'Back-office', partner: 'Espace partenaire', driver: 'App livreur' };
const ERR: Record<string, string> = { open: 'en cours', resolved: 'résolue', ignored: 'ignorée' };
const since = (days: number) => new Date(Date.now() - days * 86_400_000);
const when = (d: Date) => date(d, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).replace(':', ' h ').replace(',', '');

/** Détail lisible d'une action (jamais de données personnelles). */
function detail(kind: string, d: Record<string, unknown>) {
  const q = (s: unknown) => (s ? ` · « ${String(s)} »` : '');
  switch (kind) {
    case 'agency.days_offered':
      return `+${String(d.days)} j${q(d.reason)}`;
    case 'agency.suspended':
    case 'deletion.requested':
      return String(d.reason ?? '');
    case 'maintenance.started':
    case 'maintenance.scheduled':
      return `${SCOPE[String(d.scope)] ?? String(d.scope)}${q(d.reason)}`;
    case 'admin.created':
    case 'admin.role':
      return d.role === 'super_admin' ? 'super admin' : d.role ? 'support' : '';
    case 'error.status':
      return ERR[String(d.status)] ?? String(d.status ?? '');
    case 'sessions.revoked':
      return `${String(d.n)} session(s) · ${d.kind === 'driver' ? 'livreur' : 'compte'}`;
    case 'announcement.sent':
      return `« ${String(d.title)} » · ${String(d.agencies)} agences`;
    case 'export':
      return `${WHAT[String(d.what)] ?? String(d.what)} · ${String(d.rows)} lignes`;
    case 'price.changed':
      return Object.values(d).map(String).join(' · ');
    default:
      return '';
  }
}
const target = (kind: string, d: Record<string, unknown>, agency: string | null) => agency ?? (kind === 'export' ? (WHAT[String(d.what)] ?? '—') : kind.startsWith('admin.') && d.email ? String(d.email) : '—');

/** C-23 : chaque action de la console, avec son auteur réel ; table en ajout seulement, réservée aux super admins. */
export default async function Journal({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  await requireAdmin('super');
  const { db } = getDb();
  const l = schema.adminAudit;
  const days = { '7': 7, '30': 30, '90': 90 }[sp.days ?? '30'] ?? null;
  const rows = await db
    .select({ id: l.id, at: l.createdAt, actor: l.actorName, kind: l.kind, data: l.data, agencyId: l.agencyId, agency: schema.agencies.name })
    .from(l)
    .leftJoin(schema.agencies, eq(schema.agencies.id, l.agencyId))
    .where(and(sp.kind ? eq(l.kind, sp.kind) : undefined, sp.actor ? eq(l.actorName, sp.actor) : undefined, sp.agency ? eq(l.agencyId, sp.agency) : undefined, days ? gte(l.createdAt, since(days)) : undefined))
    .orderBy(desc(l.createdAt))
    .limit(500);
  const actors = await db.selectDistinct({ name: l.actorName }).from(l);
  const agencies = await db.selectDistinct({ id: schema.agencies.id, name: schema.agencies.name }).from(l).innerJoin(schema.agencies, eq(schema.agencies.id, l.agencyId));
  const view = rows.map((r) => ({ ...r, d: r.data as Record<string, unknown> }));
  return (
    <>
      <div className="pgh">
        <div>
          <div className="crumb">Plateforme</div>
          <h1>Journal des actions</h1>
          <div className="sub">Chaque action de la console, avec son auteur réel. Personne ne peut le modifier.</div>
        </div>
        <div className="acts">
          <CsvExport what="journal" file="koeda-journal" rows={view.map((r) => ({ Date: r.at.toISOString().slice(0, 16).replace('T', ' '), Auteur: r.actor, Action: LABEL[r.kind] ?? r.kind, Cible: target(r.kind, r.d, r.agency), Détail: detail(r.kind, r.d) }))} />
        </div>
      </div>
      <div className="toolbar">
        <ChipSelect param="actor" label="Auteur" options={actors.map((a) => ({ value: a.name, label: a.name }))} />
        <ChipSelect param="kind" label="Type d'action" options={Object.entries(LABEL).map(([value, label]) => ({ value, label }))} />
        <ChipSelect param="agency" label="Agence" options={agencies.map((a) => ({ value: a.id, label: a.name }))} />
        <ChipSelect param="days" label="Période" icon={Calendar03Icon} options={[{ value: '7', label: '7 jours' }, { value: '30', label: '30 jours' }, { value: '90', label: '90 jours' }, { value: 'all', label: 'Tout' }]} />
      </div>
      <div className="card">
        {view.length ? (
          <table className="tbl num">
            <thead><tr><th>Date</th><th className="hm">Auteur</th><th>Action</th><th className="hm">Cible</th><th className="hm">Détail</th></tr></thead>
            <tbody>
              {view.map((r) => (
                <tr key={r.id}>
                  <td>{when(r.at)}</td>
                  <td className="hm">{r.actor}</td>
                  <td>{LABEL[r.kind] ?? r.kind}</td>
                  <td className="hm">{r.agencyId ? <Link href={`/agencies/${r.agencyId}`}>{r.agency ?? 'Agence supprimée'}</Link> : target(r.kind, r.d, null)}</td>
                  <td className="hm">{detail(r.kind, r.d) || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="muted" style={{ padding: '12px 16px', margin: 0 }}>Aucune action sur cette période.</p>
        )}
      </div>
    </>
  );
}
