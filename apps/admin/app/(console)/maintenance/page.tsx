import { schema } from '@koeda/db';
import { desc } from 'drizzle-orm';
import { EndMaintenance, StartMaintenance } from '@/components/ops-actions';
import { getDb } from '@/lib/db';
import { dateTime } from '@/lib/format';
import { requireAdmin } from '@/lib/guard';

const SCOPE = { platform: 'Toute la plateforme', payments: 'Paiements (KPay)' } as const;

/** C-21 : activation immédiate et rétablissement ; la console reste accessible. */
export default async function Maintenance() {
  const admin = await requireAdmin();
  const rows = await getDb().db.select().from(schema.maintenance).orderBy(desc(schema.maintenance.startsAt)).limit(30);
  const active = rows.filter((r) => !r.endedAt);
  const isSuper = admin.role === 'super_admin';
  return (
    <>
      <div className="pgh">
        <div>
          <div className="crumb">Plateforme</div>
          <h1>Maintenance</h1>
        </div>
      </div>
      <div className="money-grid">
        <section className="card card-b">
          {active.length ? (
            active.map((m) => (
              <div key={m.id} className="banner err" style={{ alignItems: 'center' }}>
                <span style={{ flex: 1 }}><b>{SCOPE[m.scope]}</b> en maintenance depuis {dateTime(m.startsAt)}{m.endsAt ? ` · fin prévue ${dateTime(m.endsAt)}` : ''}<br />{m.message.fr}</span>
                {isSuper && <EndMaintenance id={m.id} />}
              </div>
            ))
          ) : (
            <p className="muted" style={{ marginTop: 0 }}>Aucune maintenance en cours.</p>
          )}
          {isSuper && <StartMaintenance />}
        </section>
        <section className="card" style={{ overflowX: 'auto' }}>
          <div className="card-h"><h2>Historique</h2></div>
          <table className="tbl num">
            <thead><tr><th>Date</th><th>Portée</th><th>Durée</th><th>Par</th></tr></thead>
            <tbody>
              {rows.map((m) => (
                <tr key={m.id}>
                  <td>{dateTime(m.startsAt)}</td>
                  <td>{SCOPE[m.scope]}</td>
                  <td>{m.endedAt ? `${Math.max(1, Math.round((+m.endedAt - +m.startsAt) / 60000))} min` : 'en cours'}</td>
                  <td>{m.createdBy}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </>
  );
}
