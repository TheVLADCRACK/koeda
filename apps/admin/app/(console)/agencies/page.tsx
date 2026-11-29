import Link from 'next/link';
import { AgencyFilters } from '@/components/agency-filters';
import { listAgencies, STATUS_LABEL, type AgencyStatus } from '@/lib/data';
import { date, fcfa, PLAN, TONE } from '@/lib/format';

const PAGE = 25;

/** C-05 : liste filtrable (statut, pays, recherche), pagination. */
export default async function Agencies({ searchParams }: { searchParams: Promise<{ status?: string; q?: string; country?: string; page?: string }> }) {
  const sp = await searchParams;
  const all = await listAgencies();
  const q = (sp.q ?? '').toLowerCase();
  const filtered = all.filter(
    (a) => (!sp.status || a.status === sp.status) && (!sp.country || a.country === sp.country) && (!q || [a.name, a.owner, a.email, a.phone, a.city].some((v) => v?.toLowerCase().includes(q))),
  );
  const page = Math.max(1, Number(sp.page) || 1);
  const rows = filtered.slice((page - 1) * PAGE, page * PAGE);
  const counts = Object.fromEntries((Object.keys(STATUS_LABEL) as AgencyStatus[]).map((s) => [s, all.filter((a) => a.status === s).length]));
  const qs = (patch: Record<string, string>) => `/agencies?${new URLSearchParams(Object.entries({ ...sp, ...patch }).filter(([, v]) => v) as [string, string][])}`;
  return (
    <>
      <div className="pgh">
        <div>
          <div className="crumb">Pilotage</div>
          <h1>Agences</h1>
          <p className="sub">{all.length} agences inscrites · {all.filter((a) => a.orders7 > 0).length} actives</p>
        </div>
      </div>
      <AgencyFilters countries={[...new Set(all.map((a) => a.country))].sort()} />
      <div className="tabs2">
        <Link href={qs({ status: '', page: '' })} aria-current={!sp.status ? 'page' : undefined}>Toutes <span className="cnt">{all.length}</span></Link>
        {(Object.keys(STATUS_LABEL) as AgencyStatus[]).map((s) => (
          <Link key={s} href={qs({ status: s, page: '' })} aria-current={sp.status === s ? 'page' : undefined}>{STATUS_LABEL[s]} <span className="cnt">{counts[s]}</span></Link>
        ))}
      </div>
      {rows.length ? (
        <div className="card" style={{ overflowX: 'auto' }}>
          <table className="tbl num">
            <thead>
              <tr><th>Agence</th><th>Pays</th><th>Formule</th><th>Statut</th><th className="r">Commandes 7 j</th><th className="hm">Dernier paiement</th></tr>
            </thead>
            <tbody>
              {rows.map((a) => (
                <tr key={a.id}>
                  <td>
                    <Link href={`/agencies/${a.id}`} style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                      <span className="ag-logo" aria-hidden="true">{a.prefix}</span>
                      <span><b>{a.name}</b><span className="muted" style={{ display: 'block', fontSize: 12 }}>{a.city} · {a.owner ?? '—'}</span></span>
                    </Link>
                  </td>
                  <td>{a.country}</td>
                  <td>{PLAN[a.plan]}</td>
                  <td><span className={`st ${TONE[a.status]}`}>{STATUS_LABEL[a.status]}{a.status === 'trial' && a.daysLeft !== null ? ` · ${Math.max(0, a.daysLeft)} j` : ''}</span></td>
                  <td className="r">{a.orders7}</td>
                  <td className="hm">{a.lastPayment ? `${date(a.lastPayment.at, { day: 'numeric', month: 'short' })} · ${fcfa(a.lastPayment.amount, a.lastPayment.currency)}${a.lastPayment.status !== 'succeeded' ? ' · non réussi' : ''}` : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: 12 }}>
            <span className="muted" style={{ fontSize: 13 }}>{(page - 1) * PAGE + 1} à {Math.min(page * PAGE, filtered.length)} sur {filtered.length}</span>
            <span style={{ display: 'flex', gap: 8 }}>
              {page > 1 && <Link className="btn btn-secondary btn-sm" href={qs({ page: String(page - 1) })}>Précédent</Link>}
              {page * PAGE < filtered.length && <Link className="btn btn-secondary btn-sm" href={qs({ page: String(page + 1) })}>Suivant</Link>}
            </span>
          </div>
        </div>
      ) : (
        <div className="card card-b" style={{ textAlign: 'center' }}>
          <b>Aucune agence ne correspond.</b> <Link className="link" href="/agencies">Effacer les filtres</Link>
        </div>
      )}
    </>
  );
}
