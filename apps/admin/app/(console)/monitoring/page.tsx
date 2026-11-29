import { schema } from '@koeda/db';
import { desc, eq, ilike, or } from 'drizzle-orm';
import Link from 'next/link';
import { ErrorStatus } from '@/components/ops-actions';
import { dbPing } from '@/lib/data';
import { getDb } from '@/lib/db';
import { dateTime } from '@/lib/format';
import { requireAdmin } from '@/lib/guard';

const STATUS: Record<string, [string, string]> = { new: ['Nouvelle', 'err'], open: ['En cours', 'warn'], resolved: ['Résolue', 'ok'], ignored: ['Ignorée', ''] };

/**
 * C-18 / C-19 / C-20 : santé de la base et erreurs regroupées (code KOE-…, occurrences, agences touchées).
 * Les journaux détaillés restent dans Coolify ; les métriques du serveur arrivent avec la mise en production.
 */
export default async function Monitoring({ searchParams }: { searchParams: Promise<{ code?: string; all?: string }> }) {
  const { code, all } = await searchParams;
  await requireAdmin();
  const { db } = getDb();
  const g = schema.errorGroups;
  const dbMs = await dbPing();
  const rows = await db
    .select()
    .from(g)
    .where(code ? ilike(g.code, `%${code.replace(/[%_\\]/g, '')}%`) : all ? undefined : or(eq(g.status, 'new'), eq(g.status, 'open')))
    .orderBy(desc(g.lastAt))
    .limit(100);
  const detail = code ? rows.find((r) => r.code === code) : null;
  return (
    <>
      <div className="pgh">
        <div>
          <div className="crumb">Plateforme</div>
          <h1>Monitoring</h1>
        </div>
      </div>
      <div className="kpis">
        <div className="kpi2"><div className="t">Base de données</div><div className="v num">{dbMs} ms</div><div className="d up">joignable</div></div>
        <div className="kpi2"><div className="t">Erreurs non résolues</div><div className="v num">{rows.filter((r) => r.status === 'new' || r.status === 'open').length}</div></div>
        <div className="kpi2"><div className="t">Sauvegardes</div><div className="v">—</div><div className="d muted">avec la mise en production</div></div>
        <div className="kpi2"><div className="t">VPS · CPU et mémoire</div><div className="v">—</div><div className="d muted">avec la mise en production</div></div>
      </div>
      {detail ? (
        <section className="card card-b">
          <div className="crumb"><Link className="link" href="/monitoring">Erreurs</Link> / {detail.code}</div>
          <h2 style={{ margin: '6px 0' }}>{detail.message}</h2>
          <p className="muted num">{detail.source} · {detail.route} · première le {dateTime(detail.firstAt)} · dernière le {dateTime(detail.lastAt)}</p>
          <div className="kpis" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
            <div className="kpi2"><div className="t">Occurrences</div><div className="v num">{detail.count}</div></div>
            <div className="kpi2"><div className="t">Agences touchées</div><div className="v num">{detail.agencies.length}</div></div>
            <div className="kpi2"><div className="t">Dernière requête</div><div className="v num" style={{ fontSize: 13 }}>{detail.lastRequestId}</div></div>
          </div>
          <h3>Pile d&apos;appels</h3>
          <pre style={{ whiteSpace: 'pre-wrap', fontSize: 12, background: 'var(--bg-subtle)', padding: 12, borderRadius: 'var(--radius-md)', overflowX: 'auto' }}>{detail.stack ?? '—'}</pre>
          <ErrorStatus id={detail.id} status={detail.status} />
        </section>
      ) : (
        <section className="card" style={{ overflowX: 'auto' }}>
          <div className="card-h" style={{ display: 'flex', justifyContent: 'space-between' }}>
            <h2>Erreurs</h2>
            <Link className="link" href={all ? '/monitoring' : '/monitoring?all=1'}>{all ? 'Non résolues seulement' : 'Toutes'}</Link>
          </div>
          {rows.length ? (
            <table className="tbl num">
              <thead><tr><th>Erreur</th><th className="r">Occurrences</th><th className="r">Agences</th><th>Dernière</th><th>Statut</th></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td><Link href={`/monitoring?code=${r.code}`}><b>{r.message}</b></Link><span className="muted" style={{ display: 'block', fontSize: 12 }}>{r.code} · {r.source} · {r.route}</span></td>
                    <td className="r">{r.count}</td>
                    <td className="r">{r.agencies.length}</td>
                    <td>{dateTime(r.lastAt)}</td>
                    <td><span className={`st ${STATUS[r.status]?.[1] ?? ''}`}>{STATUS[r.status]?.[0]}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="muted card-b">Aucune erreur à traiter.</p>
          )}
        </section>
      )}
    </>
  );
}
