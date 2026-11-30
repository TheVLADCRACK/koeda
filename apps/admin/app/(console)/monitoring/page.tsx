import { Alert02Icon, Search01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { schema } from '@koeda/db';
import { desc, inArray } from 'drizzle-orm';
import Link from 'next/link';
import { ChipSelect, SearchField } from '@/components/chip-select';
import { CopyCode, ErrorStatus } from '@/components/ops-actions';
import { monitoring, paymentControl, workerJobs } from '@/lib/data';
import { getDb } from '@/lib/db';
import { dateTime, maskParams } from '@/lib/format';
import { requireAdmin } from '@/lib/guard';

const ST: Record<string, [string, string]> = { new: ['Nouvelle', 'ech'], open: ['En cours', 'cours'], resolved: ['Résolue', 'ann'], ignored: ['Ignorée', 'ann'] };
const future = (d: Date | null) => (d && +d > Date.now() ? d : null);
const hm = (d: Date) => new Intl.DateTimeFormat('fr', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Douala' }).format(new Date(d)).replace(':', ' h ');
const SOURCE: Record<string, string> = { api: 'API', web: 'navigateur', driver: 'app livreur', worker: 'worker' };
type Row = typeof schema.errorGroups.$inferSelect;
function ago(d: Date) {
  const m = Math.max(1, Math.round((Date.now() - +d) / 60_000));
  return m < 60 ? `il y a ${m} min` : m < 1440 ? `il y a ${Math.round(m / 60)} h` : m < 2880 ? 'hier' : dateTime(d);
}
const span = (r: Row) => {
  const h = Math.max(1, Math.round((+r.lastAt - +r.firstAt) / 3_600_000));
  return h < 48 ? `sur ${h} heure${h > 1 ? 's' : ''}` : `sur ${Math.round(h / 24)} jours`;
};
const title = (r: Row) => maskParams(r.message).split(/\s+params: /)[0]!;
function select(rows: Row[], sp: Record<string, string | undefined>) {
  const q = (sp.q ?? '').toLowerCase();
  const status = sp.status ?? 'unresolved';
  return rows.filter(
    (r) =>
      (status === 'all' || (status === 'unresolved' ? r.status === 'new' || r.status === 'open' : r.status === status)) &&
      (!sp.source || r.source === sp.source) &&
      (!sp.agency || r.agencies.includes(sp.agency)) &&
      (!q || [r.code, r.message, r.route ?? ''].some((v) => v.toLowerCase().includes(q))),
  );
}

/**
 * C-18 / C-19 / C-20 : santé des services, erreurs regroupées (code KOE-…), détail d'une erreur.
 * Seules les mesures réellement prises sont affichées ; le reste arrive avec la mise en production (worker, VPS).
 */
export default async function Monitoring({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  await requireAdmin();
  const { db } = getDb();
  const g = schema.errorGroups;
  const all = await db.select().from(g).orderBy(desc(g.lastAt)).limit(300);
  const open = all.filter((r) => r.status === 'new' || r.status === 'open').length;
  const detail = sp.code ? all.find((r) => r.code === sp.code) : null;
  const agencyIds = [...new Set(all.flatMap((r) => r.agencies))];
  const names = new Map((agencyIds.length ? await db.select({ id: schema.agencies.id, name: schema.agencies.name }).from(schema.agencies).where(inArray(schema.agencies.id, agencyIds)) : []).map((x) => [x.id, x.name]));

  if (detail)
    return (
      <>
        <div className="pgh">
          <div style={{ minWidth: 0 }}>
            <div className="crumb"><Link className="link" href="/monitoring?tab=errors">Erreurs</Link> / {detail.code}</div>
            <h1 style={{ overflowWrap: 'anywhere' }}>{title(detail)}</h1>
            <div className="sub">{SOURCE[detail.source] ?? detail.source} · {detail.route} · première le {dateTime(detail.firstAt)} · dernière {ago(detail.lastAt)}</div>
          </div>
          <div className="acts">
            <ErrorStatus id={detail.id} status={detail.status} />
            <CopyCode code={detail.code} />
          </div>
        </div>
        <div className="kpis k3">
          <div className="kpi2"><div className="t">Occurrences</div><div className="v num">{detail.count}</div><div className="d muted num">{span(detail)}</div></div>
          <div className="kpi2"><div className="t">Agences touchées</div><div className="v num">{detail.agencies.length}</div><div className="d muted">{detail.agencies.map((id) => names.get(id) ?? '—').join(', ') || 'aucune agence connue'}</div></div>
          <div className="kpi2"><div className="t">Source</div><div className="v num" style={{ fontSize: 20 }}>{SOURCE[detail.source] ?? detail.source}</div><div className="d muted num">{detail.route}</div></div>
        </div>
        <div className="lgrid" style={{ marginTop: 16 }}>
          <div className="card">
            <div className="card-h"><h3>Pile d&apos;appels</h3></div>
            <pre className="cstack">{detail.stack ? maskParams(detail.stack) : '—'}</pre>
          </div>
          <div className="card">
            <div className="card-h"><h3>Requête</h3></div>
            <table className="tbl kvt">
              <tbody>
                <tr><td>Identifiant</td><td className="num" style={{ overflowWrap: 'anywhere' }}>{detail.lastRequestId ?? '—'}</td></tr>
                <tr><td>Route</td><td>{detail.route}</td></tr>
                <tr><td>Agence</td><td>{detail.agencies.map((id) => names.get(id) ?? '—').join(', ') || '—'}</td></tr>
                <tr><td>Données</td><td>masquées : paramètres, téléphones, e-mails</td></tr>
              </tbody>
            </table>
          </div>
        </div>
        <div style={{ height: 16 }} />
        <div className="card">
          <div className="card-h"><h3>Message montré à l&apos;utilisateur</h3></div>
          <div style={{ padding: '14px 16px' }}>
            <div className="banner err" style={{ margin: 0 }}><HugeiconsIcon icon={Alert02Icon} className="ico ic-in" /> Une erreur est survenue. Code : <b>{detail.code}</b></div>
          </div>
        </div>
      </>
    );

  const tab = sp.tab === 'errors' ? 'errors' : 'health';
  const rows = select(all, sp);
  const [m, pay, jobs] = await Promise.all([monitoring(), paymentControl(), workerJobs()]);
  const kpayDown = future(pay.routing.kpayDownUntil);
  const pct = (n: number | null, d = 2) => (n === null ? '—' : `${new Intl.NumberFormat('fr', { maximumFractionDigits: d }).format(n)} %`);
  const ms = (n: number | null) => (n === null ? '—' : `${new Intl.NumberFormat('fr').format(n)} ms`);
  const notes: Record<string, string | null> = {
    payments: kpayDown ? 'KPay en panne · SasPay en relais' : pay.refused ? `${pay.refused} webhook${pay.refused > 1 ? 's' : ''} refusé${pay.refused > 1 ? 's' : ''} · 30 j` : null,
    worker: jobs ? (jobs.failed.length ? `${jobs.failed.length} travail en échec` : 'aucune file en retard') : null,
  };
  const TASKS: Record<string, string> = { 'payments.recheck': 'Contrôle des paiements', 'deletions.execute': 'Suppressions d’agence', 'monitor.purge': 'Nettoyage des mesures', 'monitor.tick': 'Mesure des services' };
  const RES: Record<string, [string, string]> = { completed: ['liv', 'Réussie'], failed: ['ech', 'Échec'], active: ['cours', 'En cours'], retry: ['aff', 'Relancée'] };
  const dur = (n: number | null) => (n === null ? '' : n < 1000 ? ` · ${n} ms` : n < 60_000 ? ` · ${Math.round(n / 1000)} s` : ` · ${Math.round(n / 60_000)} min`);
  return (
    <>
      <div className="pgh">
        <div>
          <div className="crumb">Plateforme</div>
          <h1>Monitoring</h1>
          {tab === 'health' && <div className="sub">Mesuré toutes les minutes · 30 derniers jours</div>}
        </div>
        <div className="acts">
          <Link className="btn btn-secondary btn-sm" href="/monitoring/tech">Pilotage technique</Link>
          <Link className="btn btn-secondary btn-sm" href="/monitoring/logs">Journaux</Link>
        </div>
      </div>
      <div className="tabs2">
        <Link href="/monitoring" aria-current={tab === 'health' ? 'page' : undefined}>Santé</Link>
        <Link href="/monitoring?tab=errors" aria-current={tab === 'errors' ? 'page' : undefined}>Erreurs {open > 0 && <span className="cnt red">{open}</span>}</Link>
      </div>

      {tab === 'health' ? (
        <>
          <div className="kpis">
            <div className="kpi2"><div className="t">API · médiane</div><div className="v num">{ms(m.median)}</div><div className="d muted num">95e centile : {ms(m.p95)}</div></div>
            <div className="kpi2"><div className="t">Taux d&apos;erreur · 24 h</div><div className="v num">{pct(m.errorRate)}</div><div className={`d ${m.errorRate !== null && m.errorRate >= 1 ? 'down' : 'up'} num`}>seuil d&apos;alerte : 1 %</div></div>
            <div className="kpi2"><div className="t">VPS · CPU et mémoire</div><div className="v num">{m.host ? `${m.host.cpu} % · ${m.host.memory} %` : '—'}</div><div className="d muted num">{m.host ? `${m.host.cores} vCPU · ${m.host.memoryGb} Go` : 'mesuré par le worker'}</div></div>
            <div className="kpi2"><div className="t">Disque</div><div className="v num">{m.host ? `${m.host.disk} %` : '—'}</div><div className={`d ${m.host && m.host.disk >= 85 ? 'down' : 'up'} num`}>sauvegarde chaque nuit · 03 h 00</div></div>
          </div>
          <div style={{ height: 16 }} />
          <div className="card">
            <div className="card-h"><h3>Services</h3><span className="cap" style={{ margin: 0 }}>un trait = un jour</span></div>
            {m.services.map((x) => (
              <div key={x.key} className="svc">
                <i className="live" style={{ background: !x.measured ? 'var(--neutral)' : x.lastOk === false ? 'var(--danger)' : x.uptime !== null && x.uptime < 99.9 ? 'var(--warning)' : 'var(--success)' }} />
                <b>{x.label}</b>
                <span className="muted grow">{x.measured ? (notes[x.key] ?? '') : 'non mesuré pour le moment'}</span>
                {x.measured && (
                  <span className="upt" aria-label={`Disponibilité sur 30 jours : ${pct(x.uptime)}`}>
                    {x.bars.map((v, i) => <i key={i} className={v !== null && v < 0.999 ? 'w' : undefined} style={v === null ? { background: 'var(--border)' } : undefined} />)}
                  </span>
                )}
                <span className="num">{x.measured ? pct(x.uptime) : '—'}</span>
              </div>
            ))}
          </div>
          <div className="lgrid" style={{ marginTop: 16 }}>
            <div className="card">
              <div className="card-h"><h3>Routes les plus lentes · 24 h</h3></div>
              {m.slow.length ? (
                <table className="tbl num">
                  <thead><tr><th>Route</th><th className="r">Médiane</th><th className="r">95e</th><th className="r hm">Erreurs</th></tr></thead>
                  <tbody>{m.slow.map((r) => <tr key={r.route}><td>{r.route}</td><td className="r">{ms(r.median)}</td><td className="r">{ms(r.p95)}</td><td className="r hm">{pct(r.errors, 1)}</td></tr>)}</tbody>
                </table>
              ) : (
                <p className="muted" style={{ padding: '12px 16px', margin: 0 }}>Aucune requête sur 24 h.</p>
              )}
            </div>
            <div className="card">
              <div className="card-h"><h3>Tâches planifiées</h3></div>
              <table className="tbl num">
                <thead><tr><th>Tâche</th><th className="hm">Dernière</th><th>Résultat</th></tr></thead>
                <tbody>
                  {Object.entries(TASKS).filter(([k]) => k !== 'monitor.tick').map(([k, label]) => {
                    const j = jobs?.last.get(k);
                    const res = j && RES[j.state];
                    return (
                      <tr key={k}>
                        <td>{label}</td>
                        <td className="hm">{j ? `${hm(j.at)}${dur(j.ms)}` : 'jamais exécutée'}</td>
                        <td>{res ? <span className={`st ${res[0]}`}>{res[1]}</span> : <span className="muted">—</span>}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="toolbar">
            <SearchField placeholder="Code KOE-…, message, route" icon={Search01Icon} />
            <ChipSelect param="status" label="Statut" options={[{ value: 'unresolved', label: 'Non résolues' }, { value: 'new', label: 'Nouvelles' }, { value: 'open', label: 'En cours' }, { value: 'resolved', label: 'Résolues' }, { value: 'ignored', label: 'Ignorées' }, { value: 'all', label: 'Toutes' }]} />
            <ChipSelect param="source" label="Source" options={[...new Set(all.map((r) => r.source))].map((s) => ({ value: s, label: SOURCE[s] ?? s }))} />
            <ChipSelect param="agency" label="Agence" options={agencyIds.map((id) => ({ value: id, label: names.get(id) ?? id }))} />
          </div>
          <div className="card">
            {rows.length ? (
              <table className="tbl num">
                <thead><tr><th>Erreur</th><th className="r">Occurrences</th><th className="r hm">Agences</th><th className="hm">Dernière</th><th>Statut</th></tr></thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id}>
                      <td style={{ maxWidth: 520 }}>
                        <Link href={`/monitoring?code=${r.code}`}><b style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{title(r)}</b></Link>
                        <div className="muted" style={{ fontSize: 12 }}>{r.code} · {SOURCE[r.source] ?? r.source} · {r.route}</div>
                      </td>
                      <td className="r">{r.count}</td>
                      <td className="r hm">{r.agencies.length}</td>
                      <td className="hm">{ago(r.lastAt)}</td>
                      <td><span className={`st ${ST[r.status]?.[1] ?? ''}`}>{ST[r.status]?.[0] ?? r.status}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="muted" style={{ padding: '12px 16px', margin: 0 }}>Aucune erreur à traiter.</p>
            )}
          </div>
        </>
      )}
    </>
  );
}
