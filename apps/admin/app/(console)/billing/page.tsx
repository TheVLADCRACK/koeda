import Link from 'next/link';
import { TrialBatch } from '@/components/trial-batch';
import { billingSummary, listAgencies, openPayments, STATUS_LABEL } from '@/lib/data';
import { date, dateTime, fcfa, PAY_STATUS, PLAN, TONE } from '@/lib/format';
import { requireAdmin } from '@/lib/guard';

/** C-12 / C-13 / C-14 : abonnements (prolonger en lot), paiements, contrôle KPay. Aucun paiement manuel. */
export default async function Billing({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab = 'subs' } = await searchParams;
  const admin = await requireAdmin();
  const [agencies, payments] = await Promise.all([listAgencies(), openPayments()]);
  const { fcfa30, waiting, stuck, failed, soon } = billingSummary(payments, agencies);
  const count = (s: string) => agencies.filter((a) => a.status === s).length;
  return (
    <>
      <div className="pgh">
        <div>
          <div className="crumb">Revenus</div>
          <h1>Abonnements et paiements</h1>
        </div>
      </div>
      <div className="tabs2">
        {[['subs', 'Abonnements'], ['payments', 'Paiements'], ['kpay', 'Contrôle KPay']].map(([k, l]) => (
          <Link key={k} href={`/billing?tab=${k}`} aria-current={tab === k ? 'page' : undefined}>{l}{k === 'kpay' && stuck.length > 0 && <span className="cnt red">{stuck.length}</span>}</Link>
        ))}
      </div>

      {tab === 'subs' && (
        <>
          <div className="kpis" style={{ gridTemplateColumns: 'repeat(5, minmax(0, 1fr))' }}>
            <div className="kpi2"><div className="t">Essais</div><div className="v num">{count('trial')}</div></div>
            <div className="kpi2"><div className="t">Actifs</div><div className="v num">{count('active')}</div></div>
            <div className="kpi2"><div className="t">En grâce</div><div className="v num">{count('grace')}</div><div className="d muted">7 jours avant blocage</div></div>
            <div className="kpi2"><div className="t">Bloqués</div><div className="v num">{count('blocked')}</div></div>
            <div className="kpi2"><div className="t">Échéances · 7 j</div><div className="v num">{soon}</div></div>
          </div>
          <TrialBatch
            canWrite={admin.role === 'super_admin'}
            rows={agencies
              .filter((a) => a.status !== 'suspended')
              .sort((x, y) => (x.endsAt ?? '').localeCompare(y.endsAt ?? ''))
              .map((a) => ({ id: a.id, name: a.name, city: a.city, plan: PLAN[a.plan], status: STATUS_LABEL[a.status], tone: TONE[a.status]!, trial: a.status === 'trial', daysLeft: a.daysLeft, endsAt: a.endsAt, end: a.endsAt ? date(a.endsAt, { day: 'numeric', month: 'short' }) : '—' }))}
          />
        </>
      )}

      {tab === 'payments' && (
        <>
          <div className="kpis">
            <div className="kpi2"><div className="t">Encaissé · 30 j</div><div className="v num">{fcfa(fcfa30)}</div><div className="d muted">FCFA · réussis seulement</div></div>
            <div className="kpi2"><div className="t">En attente</div><div className="v num">{waiting.length}</div><div className="d muted">dont {stuck.length} depuis plus de 24 h</div></div>
            <div className="kpi2"><div className="t">Échoués · 30 j</div><div className="v num">{failed.length}</div></div>
            <div className="kpi2"><div className="t">Paiements listés</div><div className="v num">{payments.length}</div><div className="d muted">200 derniers</div></div>
          </div>
          <PaymentsTable rows={payments} />
        </>
      )}

      {tab === 'kpay' && (
        <>
          <div className="banner info" role="status"><span>Le statut d&apos;un paiement ne vient que de KPay (webhook signé puis relecture). Le contrôle de nuit et « Vérifier maintenant » arrivent avec le worker, à la mise en production ; un paiement n&apos;est jamais modifié à la main.</span></div>
          <section className="card">
            <div className="card-h"><h2>Bloqués en attente depuis plus de 24 h <span className="cnt">{stuck.length}</span></h2></div>
            {stuck.length ? <PaymentsTable rows={stuck} /> : <p className="muted card-b">Rien à traiter.</p>}
          </section>
        </>
      )}
    </>
  );
}

function PaymentsTable({ rows }: { rows: Awaited<ReturnType<typeof openPayments>> }) {
  return rows.length ? (
    <div className="card" style={{ overflowX: 'auto' }}>
      <table className="tbl num">
        <thead><tr><th>Date</th><th>Agence</th><th>Formule</th><th className="r">Montant</th><th>Moyen</th><th>Référence</th><th>Statut</th></tr></thead>
        <tbody>
          {rows.map((p) => (
            <tr key={p.id}>
              <td>{dateTime(p.at)}</td>
              <td><Link href={`/agencies/${p.agencyId}?tab=payments`}><b>{p.agency}</b></Link></td>
              <td>{PLAN[p.plan]} · {p.months} mois</td>
              <td className="r">{fcfa(p.amount, p.currency)}</td>
              <td>{{ orange: 'Orange Money', mtn: 'MTN MoMo', card: 'Carte' }[p.method]}</td>
              <td>{p.ref ?? '—'}</td>
              <td><span className={`st ${PAY_STATUS[p.status]?.[1] ?? ''}`}>{PAY_STATUS[p.status]?.[0] ?? p.status}</span></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ) : (
    <p className="muted card-b">Pas encore de paiement.</p>
  );
}
