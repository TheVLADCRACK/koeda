import Link from 'next/link';
import { loadAnalytics } from '@/lib/analytics';
import { fcfa } from '@/lib/format';

const sign = (n: number) => (n > 0 ? `+ ${fcfa(n)}` : n < 0 ? `− ${fcfa(-n)}` : fcfa(0));
const pct = (now: number, before: number) => (before ? `${now >= before ? '▲' : '▼'} ${Math.abs(Math.round(((now - before) / before) * 100))} %` : null);
const short = (n: number) => (n >= 1_000_000 ? `${(n / 1_000_000).toLocaleString('fr', { maximumFractionDigits: 2 })} M F` : fcfa(n));

/** C-29 (revenus) et C-30 (croissance) : chiffres calculés sur les paiements réussis et l'activité réelle. */
export default async function Analytics({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  const t = tab === 'growth' ? 'growth' : 'revenue';
  const { revenue: r, growth: g } = await loadAnalytics();
  const month = new Intl.DateTimeFormat('fr', { month: 'long', year: 'numeric' }).format(new Date());
  const max = Math.max(1, ...r.series.map((x) => x.value));
  const fmax = Math.max(1, g.funnel[0]?.[1] ?? 1);
  const variation = r.mv.new + r.mv.expansion + r.mv.contraction + r.mv.lost + r.mv.reactivated;
  return (
    <>
      <div className="pgh">
        <div>
          <div className="crumb">Revenus</div>
          <h1>Analytique</h1>
          <div className="sub">{month.charAt(0).toUpperCase() + month.slice(1)} · FCFA (XAF + XOF) · autres devises à part</div>
        </div>
      </div>
      <div className="tabs2">
        <Link href="/analytics" aria-current={t === 'revenue' ? 'page' : undefined}>Revenus</Link>
        <Link href="/analytics?tab=growth" aria-current={t === 'growth' ? 'page' : undefined}>Croissance</Link>
      </div>

      {t === 'revenue' ? (
        <>
          <div className="kpis">
            <div className="kpi2"><div className="t">Encaissé brut</div><div className="v num">{fcfa(r.brut)}</div><div className="d muted num">paiements réussis{r.usd ? ` · + ${r.usd} hors FCFA` : ''}</div></div>
            <div className="kpi2"><div className="t">Commissions KPay</div><div className="v num muted">—</div><div className="d muted num">taux du contrat à renseigner</div></div>
            <div className="kpi2"><div className="t">Mois précédent</div><div className="v num">{fcfa(r.brutPrev)}</div><div className={`d ${r.brut >= r.brutPrev ? 'up' : 'down'} num`}>{pct(r.brut, r.brutPrev) ?? '—'} ce mois-ci</div></div>
            <div className="kpi2"><div className="t">MRR · ARR</div><div className="v num">{fcfa(r.mrr)} · {short(r.mrr * 12)}</div><div className={`d ${r.mrr >= r.mrrPrev ? 'up' : 'down'} num`}>{pct(r.mrr, r.mrrPrev) ?? '—'}</div></div>
          </div>
          <div className="lgrid" style={{ marginTop: 16 }}>
            <div className="card">
              <div className="card-h"><h3>MRR par mois</h3></div>
              <div style={{ padding: '14px 16px 12px' }}>
                <svg viewBox="0 0 600 170" style={{ width: '100%', height: 'auto', display: 'block' }} role="img" aria-label="MRR des six derniers mois">
                  <line x1="0" y1="140" x2="600" y2="140" stroke="var(--border)" />
                  {r.series.map((x, i) => {
                    const h = (x.value / max) * 120;
                    return (
                      <g key={i}>
                        <rect x={i * 100 + 25} y={140 - h} width="50" height={h} rx="8" fill={i === 5 ? 'var(--accent)' : 'var(--accent-soft)'}><title>{`${x.label} : ${fcfa(x.value)}`}</title></rect>
                        <text x={i * 100 + 50} y="160" textAnchor="middle" fontSize="11" fill="var(--text-muted)">{x.label}</text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            </div>
            <div className="card">
              <div className="card-h"><h3>Mouvements du MRR</h3><span className="cap" style={{ margin: 0 }}>ce mois-ci</span></div>
              <table className="tbl kvt num">
                <tbody>
                  <tr><td>Nouveau</td><td className="up">{sign(r.mv.new)}</td></tr>
                  <tr><td>Expansion (formule supérieure)</td><td className="up">{sign(r.mv.expansion)}</td></tr>
                  <tr><td>Contraction</td><td>{sign(r.mv.contraction)}</td></tr>
                  <tr><td>Perdu</td><td style={{ color: 'var(--danger-text)' }}>{sign(r.mv.lost)}</td></tr>
                  <tr><td>Réactivé</td><td>{sign(r.mv.reactivated)}</td></tr>
                  <tr><td><b>Variation</b></td><td><b>{sign(variation)}</b></td></tr>
                </tbody>
              </table>
            </div>
          </div>
          <div className="kpis" style={{ marginTop: 16 }}>
            <div className="kpi2"><div className="t">NRR</div><div className="v num">{r.nrr === null ? '—' : `${r.nrr} %`}</div><div className="d muted num">sur 3 mois</div></div>
            <div className="kpi2"><div className="t">GRR</div><div className="v num">{r.grr === null ? '—' : `${r.grr} %`}</div><div className="d muted num">sur 3 mois</div></div>
            <div className="kpi2"><div className="t">ARPA</div><div className="v num">{r.arpa === null ? '—' : fcfa(r.arpa)}</div><div className="d muted num">revenu moyen par agence</div></div>
            <div className="kpi2"><div className="t">LTV / CAC</div><div className="v num muted">—</div><div className="d muted num">dépenses d&apos;acquisition non saisies</div></div>
          </div>
        </>
      ) : (
        <>
          <div className="kpis">
            <div className="kpi2"><div className="t">Délai d&apos;activation</div><div className="v num">{g.delay === null ? '—' : `${g.delay.toLocaleString('fr', { maximumFractionDigits: 1 })} jours`}</div><div className="d muted num">inscription → première livrée</div></div>
            <div className="kpi2"><div className="t">Actives / jour</div><div className="v num">{g.active.day}</div><div className="d muted num">semaine {g.active.week} · mois {g.active.month}</div></div>
            <div className="kpi2"><div className="t">Taux d&apos;essai converti</div><div className="v num">{g.conversion === null ? '—' : `${g.conversion} %`}</div><div className="d muted num">essais terminés</div></div>
            <div className="kpi2"><div className="t">À risque de départ</div><div className="v num">{g.risk.length}</div><div className="d muted num">voir la liste</div></div>
          </div>
          <div className="lgrid" style={{ marginTop: 16 }}>
            <div className="card">
              <div className="card-h"><h3>Entonnoir d&apos;activation</h3></div>
              <div style={{ padding: '12px 16px' }}>
                {g.funnel.map(([l, n]) => (
                  <div key={l} className="hbar"><span className="lb">{l}</span><span className="bw"><i style={{ width: `${Math.round((n / fmax) * 100)}%` }} /></span><b className="num">{n}</b></div>
                ))}
              </div>
            </div>
            <div className="card">
              <div className="card-h"><h3>Risque de départ</h3></div>
              {g.risk.length ? (
                <table className="tbl">
                  <thead><tr><th>Agence</th><th>Signal</th></tr></thead>
                  <tbody>{g.risk.map((x) => <tr key={x.id}><td><Link href={`/agencies/${x.id}`}>{x.name}</Link></td><td>{x.signal}</td></tr>)}</tbody>
                </table>
              ) : (
                <p className="muted" style={{ padding: '12px 16px', margin: 0 }}>Aucune agence à risque pour le moment.</p>
              )}
            </div>
          </div>
          <div className="card" style={{ marginTop: 16 }}>
            <div className="card-h"><h3>Canaux d&apos;acquisition</h3><span className="cap" style={{ margin: 0 }}>réponse « Comment avez-vous connu Koeda ? » et parrainages</span></div>
            {g.channels.length ? (
              <table className="tbl num">
                <thead><tr><th>Canal</th><th className="r">Inscriptions</th><th className="r">Abonnées</th><th className="r">Conversion</th></tr></thead>
                <tbody>{g.channels.map((c) => <tr key={c.label}><td>{c.label}</td><td className="r">{c.signed}</td><td className="r">{c.paid}</td><td className="r">{c.signed ? Math.round((c.paid / c.signed) * 100) : 0} %</td></tr>)}</tbody>
              </table>
            ) : (
              <p className="muted" style={{ padding: '12px 16px', margin: 0 }}>Pas encore de réponse.</p>
            )}
          </div>
        </>
      )}
    </>
  );
}
