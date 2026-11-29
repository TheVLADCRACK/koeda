import { DURATIONS, PLANS, TRIAL_DAYS } from '@koeda/core';
import { schema } from '@koeda/db';
import { asc, desc } from 'drizzle-orm';
import { AdminRow } from '@/components/admin-actions';
import { PriceCell } from '@/components/ops-actions';
import { getDb } from '@/lib/db';
import { date } from '@/lib/format';
import { requireAdmin } from '@/lib/guard';

/** C-24 (tarifs) et C-28 (administrateurs). */
export default async function Settings() {
  const admin = await requireAdmin();
  const { db } = getDb();
  const pp = schema.planPrices;
  const history = await db.select().from(pp).orderBy(desc(pp.validFrom), asc(pp.currencyCode), asc(pp.plan));
  const current = (plan: string, cur: string) => history.find((h) => h.plan === plan && h.currencyCode === cur && h.validFrom <= new Date().toISOString().slice(0, 10))?.monthly ?? 0;
  const admins = await db.select({ id: schema.adminUser.id, name: schema.adminUser.name, email: schema.adminUser.email, role: schema.adminUser.role, createdAt: schema.adminUser.createdAt }).from(schema.adminUser).orderBy(asc(schema.adminUser.name));
  const isSuper = admin.role === 'super_admin';
  return (
    <>
      <div className="pgh">
        <div>
          <div className="crumb">Plateforme</div>
          <h1>Réglages</h1>
        </div>
      </div>
      <div className="stack-16">
        <section className="card" style={{ overflowX: 'auto' }}>
          <div className="card-h" style={{ display: 'block' }}>
            <h2>Prix mensuels</h2>
            <p className="muted" style={{ fontSize: 13 }}>Un changement ne s&apos;applique qu&apos;aux nouveaux paiements. Un abonnement en cours garde son prix. Hors zone FCFA : carte KPay, conversion faite par KPay.</p>
          </div>
          <table className="tbl num">
            <thead><tr><th>Zone</th><th>Devise</th>{PLANS.map((p) => <th key={p} className="r">{{ essentiel: 'Essentiel', pro: 'Pro', business: 'Business' }[p]}</th>)}</tr></thead>
            <tbody>
              {(['XAF', 'XOF'] as const).map((c) => (
                <tr key={c}>
                  <td>{c === 'XAF' ? 'CEMAC (et carte ailleurs)' : 'UEMOA'}</td>
                  <td>{c}</td>
                  {PLANS.map((p) => <td key={p} className="r"><PriceCell plan={p} currency={c} value={current(p, c)} canWrite={isSuper} /></td>)}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="muted card-b" style={{ fontSize: 13 }}>Remise du paiement annuel 20 % · durées {DURATIONS.join(', ')} mois · essai {TRIAL_DAYS} jours · grâce 7 jours avant blocage.</p>
        </section>
        <section className="card">
          <div className="card-h" style={{ display: 'block' }}>
            <h2>Administrateurs</h2>
            <p className="muted" style={{ fontSize: 13 }}>Super admin : tout. Support : lecture seule et réponses au support. Ajout d&apos;un administrateur : <code>npm run admin:create</code> (l&apos;invitation par e-mail arrive avec l&apos;envoi d&apos;e-mails).</p>
          </div>
          {admins.map((a) => <AdminRow key={a.id} admin={{ ...a, since: date(a.createdAt) }} self={a.id === admin.id} canWrite={isSuper} />)}
        </section>
      </div>
    </>
  );
}
