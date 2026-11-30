import { count, desc, eq } from 'drizzle-orm';
import Link from 'next/link';
import { createPost } from '../actions/posts';
import { DailyChart, Kpi } from '@/components/admin/charts';
import { db, schema } from '@/lib/db';
import { daily, previous, rangeOf, staleArticles, totals } from '@/lib/stats';

export const metadata = { title: 'Tableau de bord' };

export default async function Dashboard() {
  const r = rangeOf({ d: '30' });
  const [cur, prev, days, stale, [demandes], [broken], drafts, cron] = await Promise.all([
    totals(r), totals(previous(r)), daily(r), staleArticles(),
    db.select({ n: count() }).from(schema.contactRequests).where(eq(schema.contactRequests.status, 'new')),
    db.select({ n: count() }).from(schema.brokenLinks),
    db.select({ id: schema.posts.id, title: schema.posts.title, updatedAt: schema.posts.updatedAt, status: schema.posts.status }).from(schema.posts).orderBy(desc(schema.posts.updatedAt)).limit(6),
    db.select().from(schema.cronRuns),
  ]);
  const failed = cron.filter((c) => c.lastError);
  return (
    <>
      <div className="ah">
        <div><h1>Tableau de bord</h1><p>30 derniers jours</p></div>
        <form action={createPost}><button className="btn btn-primary btn-sm">Nouvel article</button></form>
      </div>
      {(demandes?.n ?? 0) > 0 && <p className="banner info"><span><b>{demandes!.n}</b> nouvelle(s) demande(s) de démo. <Link className="link" href="/blog/admin/demandes">Voir</Link></span></p>}
      {(broken?.n ?? 0) > 0 && <p className="banner warn"><span><b>{broken!.n}</b> lien(s) cassé(s) dans les articles. <Link className="link" href="/blog/admin/redirections">Corriger</Link></span></p>}
      {failed.map((c) => <p key={c.task} className="banner err">Tâche planifiée « {c.task} » en échec : {c.lastError}</p>)}
      <div className="kgrid">
        <Kpi label="Visiteurs" v={cur.visitors} prev={prev.visitors} />
        <Kpi label="Clics « Créer mon compte »" v={cur.signup_clicks ?? 0} prev={prev.signup_clicks} />
        <Kpi label="Comptes créés" v={cur.signups} prev={prev.signups} />
        <Kpi label="Demandes de démo" v={cur.demos ?? 0} prev={prev.demos} />
      </div>
      <div className="panel" style={{ marginBottom: 16 }}><div className="panel-h">Visiteurs par jour <Link className="link" href="/blog/admin/statistiques">Toutes les statistiques →</Link></div><div className="panel-b"><DailyChart data={days} /></div></div>
      <div className="split">
        <div className="panel">
          <div className="panel-h">Derniers articles modifiés</div>
          <div className="panel-b stack" style={{ gap: 8 }}>{drafts.map((d) => <Link key={d.id} href={`/blog/admin/articles/${d.id}`} className="link">{d.title} <span className="muted">· {d.status}</span></Link>)}{!drafts.length && <p className="muted">Aucun article.</p>}</div>
        </div>
        <div className="panel">
          <div className="panel-h">À mettre à jour</div>
          <div className="panel-b stack" style={{ gap: 8 }}>
            <p className="help" style={{ margin: 0 }}>Non modifiés depuis 6 mois, trafic en baisse.</p>
            {stale.map((s) => <Link key={s.id} href={`/blog/admin/articles/${s.id}`} className="link">{s.title} <span className="muted">({s.before} → {s.now} vues)</span></Link>)}
            {!stale.length && <p className="muted">Rien à signaler.</p>}
          </div>
        </div>
      </div>
    </>
  );
}
