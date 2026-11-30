import Link from 'next/link';
import { Bars, DailyChart, Kpi } from '@/components/admin/charts';
import { articles, breakdown, daily, placements, previous, rangeOf, searchConsole, totals } from '@/lib/stats';

export const metadata = { title: 'Statistiques' };
const PLACE: Record<string, string> = { hero: 'Héros', header: 'En-tête', menu: 'Menu mobile', sticky: 'Barre collante', pricing: 'Page tarifs', 'home-pricing': 'Tarifs (accueil)', final: 'Appel final', footer: 'Pied de page', article: 'Article', 'article-simulator': 'Simulateur (article)', 'home-simulator': 'Simulateur (accueil)', simulator: 'Simulateur' };

export default async function Stats({ searchParams }: { searchParams: Promise<{ d?: string; from?: string; to?: string }> }) {
  const sp = await searchParams;
  const r = rangeOf(sp);
  const [cur, prev, days, pages, sources, campaigns, countries, devices, browsers, place, arts, gsc] = await Promise.all([
    totals(r), totals(previous(r)), daily(r), breakdown(r, 'path'), breakdown(r, 'source'), breakdown(r, 'utm_campaign'), breakdown(r, 'country'), breakdown(r, 'device'), breakdown(r, 'browser'), placements(r), articles(r), searchConsole(r),
  ]);
  const rate = cur.visitors ? Math.round((cur.signups / cur.visitors) * 1000) / 10 : 0;
  const q = (extra: string) => `/blog/admin/statistiques?${extra}`;
  return (
    <>
      <div className="ah">
        <div><h1>Statistiques</h1><p>Du {r.from} au {r.to} · mesure sans cookie · robots et vos propres visites exclus</p></div>
        <div className="ah-acts">
          <nav className="seg-l">{[7, 30, 90].map((d) => <Link key={d} href={q(`d=${d}`)} className={!sp.from && r.days === d ? 'on' : ''}>{d} j</Link>)}</nav>
          <form className="filters" style={{ margin: 0 }}><input className="input" type="date" name="from" defaultValue={sp.from} aria-label="Du" /><input className="input" type="date" name="to" defaultValue={sp.to} aria-label="Au" /><button className="btn btn-secondary btn-sm">OK</button></form>
          <a className="btn btn-secondary btn-sm" href={`/api/admin/stats?from=${r.from}&to=${r.to}`}>Exporter en CSV</a>
        </div>
      </div>
      <div className="kgrid">
        <Kpi label="Visiteurs uniques" v={cur.visitors} prev={prev.visitors} />
        <Kpi label="Pages vues" v={cur.pageviews} prev={prev.pageviews} />
        <Kpi label="Clics « Créer mon compte »" v={cur.signup_clicks ?? 0} prev={prev.signup_clicks} />
        <Kpi label="Comptes créés (confirmés par l’app)" v={cur.signups} prev={prev.signups} />
        <Kpi label="Taux visiteurs → comptes" v={rate} pct />
        <Kpi label="Demandes de démo" v={cur.demos ?? 0} prev={prev.demos} />
        <Kpi label="Clics WhatsApp" v={cur.whatsapp ?? 0} prev={prev.whatsapp} />
        <Kpi label="Téléchargements APK" v={cur.apk ?? 0} prev={prev.apk} />
      </div>
      <div className="panel" style={{ marginBottom: 16 }}><div className="panel-h">Visiteurs par jour <span className="muted">barres vertes : clics d’inscription</span></div><div className="panel-b"><DailyChart data={days} /></div></div>
      <div className="grid-3" style={{ marginBottom: 16 }}>
        <div className="panel"><div className="panel-h">Clics d’inscription par emplacement</div><div className="panel-b"><Bars rows={place} label={(k) => PLACE[k] ?? k} /></div></div>
        <div className="panel"><div className="panel-h">Sources</div><div className="panel-b"><Bars rows={sources} /></div></div>
        <div className="panel"><div className="panel-h">Pages les plus vues</div><div className="panel-b"><Bars rows={pages} /></div></div>
        <div className="panel"><div className="panel-h">Campagnes UTM</div><div className="panel-b"><Bars rows={campaigns.filter((c) => c.k !== '—')} /></div></div>
        <div className="panel"><div className="panel-h">Pays</div><div className="panel-b"><Bars rows={countries} /></div></div>
        <div className="panel"><div className="panel-h">Appareils et navigateurs</div><div className="panel-b stack"><Bars rows={devices} /><Bars rows={browsers} /></div></div>
      </div>
      <div className="panel" style={{ marginBottom: 16 }}>
        <div className="panel-h">Articles qui convertissent le mieux · simulations : {cur.simulations ?? 0}</div>
        <div className="tw"><table className="t">
          <thead><tr><th>Article</th><th className="r">Vues</th><th className="r">Lecture moy.</th><th className="r">Profondeur</th><th className="r">Clics inscription</th><th className="r">Comptes créés</th></tr></thead>
          <tbody>{arts.map((a) => <tr key={a.id}><td><Link href={`/blog/admin/articles/${a.id}`}>{a.title}</Link></td><td className="r">{a.views}</td><td className="r">{a.avg_s} s</td><td className="r">{a.depth} %</td><td className="r">{a.clicks}</td><td className="r">{a.signups}</td></tr>)}
            {!arts.length && <tr><td colSpan={6} className="muted">Aucun article publié.</td></tr>}</tbody>
        </table></div>
      </div>
      <div className="split">
        <div className="panel">
          <div className="panel-h">Search Console : articles</div>
          <div className="tw"><table className="t">
            <thead><tr><th>Page</th><th className="r">Clics</th><th className="r">Évolution</th><th className="r">Impressions</th><th className="r">Position</th></tr></thead>
            <tbody>{gsc.trend.map((g) => {
              const d = (g.clicks ?? 0) - (g.prev ?? 0);
              return <tr key={g.page}><td>{g.page}</td><td className="r">{g.clicks ?? 0}</td><td className="r" style={{ color: d > 0 ? 'var(--success-text)' : d < 0 ? 'var(--danger-text)' : undefined }}>{d > 0 ? `▲ ${d}` : d < 0 ? `▼ ${-d}` : '='}</td><td className="r">{g.impressions ?? 0}</td><td className="r">{g.position ?? '—'}</td></tr>;
            })}{!gsc.trend.length && <tr><td colSpan={5} className="muted">Search Console non connectée ou pas encore de données (Intégrations).</td></tr>}</tbody>
          </table></div>
        </div>
        <div className="panel">
          <div className="panel-h">Requêtes en page 2 (positions 11–20)</div>
          <div className="panel-b"><Bars rows={gsc.page2.map((p) => ({ k: `${p.query} · pos. ${p.position}`, v: p.impressions }))} /></div>
        </div>
      </div>
    </>
  );
}
