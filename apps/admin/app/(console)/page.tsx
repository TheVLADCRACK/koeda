import Link from 'next/link';
import { loadOverview, PERIODS, type Period } from '@/lib/data';
import { change, dateTime, fcfa } from '@/lib/format';

/** C-03 : indicateurs avec leur variation réelle, alertes priorisées, activité récente. */
export default async function Overview({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const { p } = await searchParams;
  const period = (Object.keys(PERIODS).includes(p ?? '') ? p : '30d') as Period;
  const d = await loadOverview(period);
  const k = d.kpis;
  const kpi = (t: string, v: string, delta: string | null, href: string) => (
    <Link className="kpi2" href={href}>
      <div className="t">{t}</div>
      <div className="v num">{v}</div>
      {delta && <div className="d muted num">{delta}</div>}
    </Link>
  );
  const alerts = [
    ...d.stuck.map((x) => ({ text: `Paiement en attente depuis plus de 24 h · ${x.agency} · ${fcfa(x.amount)}${x.ref ? ` · ${x.ref}` : ''}`, href: `/agencies/${x.agencyId}?tab=payments` })),
    ...d.errors.map((x) => ({ text: `Nouvelle erreur ${x.code} · ${x.message} · ${x.count} fois`, href: `/monitoring?code=${x.code}` })),
  ];
  return (
    <>
      <div className="pgh">
        <div>
          <div className="crumb">Pilotage</div>
          <h1>Vue d&apos;ensemble</h1>
        </div>
        <div className="seg2" role="group" aria-label="Période">
          {(Object.keys(PERIODS) as Period[]).map((x) => (
            <Link key={x} href={`/?p=${x}`} style={{ padding: '6px 12px', borderRadius: 9, fontSize: 13, ...(x === period ? { background: 'var(--surface)', fontWeight: 500 } : { color: 'var(--text-secondary)' }) }}>{PERIODS[x]}</Link>
          ))}
        </div>
      </div>
      <div className="kpis k3" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
        {kpi('Inscriptions', String(k.signups[0]), change(k.signups[0]!, k.signups[1]!) && `${change(k.signups[0]!, k.signups[1]!)} · ${k.signups[1]} avant`, '/agencies')}
        {kpi('Agences actives', String(k.active), 'commandes lancées en 7 j', '/agencies?status=active')}
        {kpi('Essais en cours', String(k.trials), null, '/agencies?status=trial')}
        {kpi('Abonnés payants', String(k.paying), null, '/billing')}
        {kpi('Revenu encaissé', fcfa(k.revenue[0]!), `${change(k.revenue[0]!, k.revenue[1]!) ?? ''} paiements réussis seulement`, '/billing?tab=payments')}
        {kpi('Commandes livrées', String(k.delivered[0]), 'par toutes les agences', '/agencies')}
      </div>
      <div className="money-grid">
        <section className="card">
          <div className="card-h"><h2>Alertes à traiter <span className="cnt">{alerts.length}</span></h2></div>
          {alerts.length ? alerts.map((a, i) => <Link key={i} className="row" href={a.href} style={{ display: 'block' }}>{a.text}</Link>) : <p className="muted card-b">Rien à traiter.</p>}
        </section>
        <section className="card">
          <div className="card-h"><h2>Activité récente</h2></div>
          {d.recent.map((r, i) => (
            <Link key={i} className="row" href={`/agencies/${r.agencyId}`} style={{ display: 'block' }}>
              <b>{{ signup: 'Nouvelle agence', paid: 'Paiement reçu', failed: 'Paiement échoué', payment: 'Paiement initié' }[r.kind]} · {r.agency}</b>
              <div className="muted num" style={{ fontSize: 12 }}>{r.text} · {dateTime(r.at)}</div>
            </Link>
          ))}
        </section>
      </div>
    </>
  );
}
