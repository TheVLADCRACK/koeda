import { Wrench01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { schema } from '@koeda/db';
import { desc } from 'drizzle-orm';
import { EndMaintenance, MaintenanceForm } from '@/components/ops-actions';
import { getDb } from '@/lib/db';
import { date } from '@/lib/format';
import { requireAdmin } from '@/lib/guard';

const SCOPE: Record<string, string> = { platform: 'Toute la plateforme', payments: 'Paiements (KPay)', backoffice: 'Back-office', partner: 'Espace partenaire', driver: 'App livreur' };
const hm = (d: Date) => new Intl.DateTimeFormat('fr', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Douala' }).format(d).replace(':', ' h ');
const live = (r: { endedAt: Date | null; startsAt: Date }) => !r.endedAt && +r.startsAt <= Date.now();
const planned = (r: { endedAt: Date | null; startsAt: Date }) => !r.endedAt && +r.startsAt > Date.now();
const lasted = (r: { endedAt: Date | null; startsAt: Date }) => (r.endedAt ? `${Math.max(1, Math.round((+r.endedAt - +r.startsAt) / 60000))} min` : live(r) ? 'en cours' : 'programmée');

/** C-21 : activation immédiate ou programmée, rétablissement ; la console reste accessible. */
export default async function Maintenance() {
  const admin = await requireAdmin();
  const rows = await getDb().db.select().from(schema.maintenance).orderBy(desc(schema.maintenance.startsAt)).limit(30);
  const active = rows.filter(live);
  const next = rows.filter(planned);
  const isSuper = admin.role === 'super_admin';
  const history = (
    <div className="card">
      <div className="card-h"><h3>Historique</h3></div>
      {rows.length ? (
        <table className="tbl num">
          <thead><tr><th>Date</th><th>Portée</th><th className="r">Durée</th><th className="hm">Par</th></tr></thead>
          <tbody>
            {rows.map((m) => (
              <tr key={m.id}><td>{date(m.startsAt, { day: 'numeric', month: 'short' })}</td><td>{SCOPE[m.scope]}</td><td className="r">{lasted(m)}</td><td className="hm">{m.createdBy}</td></tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="muted" style={{ padding: '12px 16px', margin: 0 }}>Aucune maintenance pour le moment.</p>
      )}
    </div>
  );
  return (
    <>
      <div className="pgh">
        <div>
          <div className="crumb">Plateforme</div>
          <h1>Maintenance</h1>
          <div className="sub">{active.length ? `${active.length} maintenance en cours` : 'Aucune maintenance en cours'}{next.length ? ` · ${next.length} programmée${next.length > 1 ? 's' : ''}` : ''}</div>
        </div>
      </div>
      {[...active, ...next].map((m) => (
        <div key={m.id} className="banner warn" style={{ marginBottom: 12 }}>
          <HugeiconsIcon icon={Wrench01Icon} className="ico ic-in" /> {SCOPE[m.scope]} {live(m) ? `en maintenance depuis ${hm(m.startsAt)}` : `en maintenance le ${date(m.startsAt, { day: 'numeric', month: 'short' })} à ${hm(m.startsAt)}`}{m.endsAt ? ` · fin prévue ${hm(m.endsAt)}` : ''}.{' '}
          {isSuper && <EndMaintenance id={m.id} link />}
        </div>
      ))}
      {isSuper ? <MaintenanceForm aside={history} /> : history}
    </>
  );
}
