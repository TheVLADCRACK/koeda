import { Calendar03Icon, Search01Icon } from '@hugeicons/core-free-icons';
import Link from 'next/link';
import { ChipSelect, SearchField } from '@/components/chip-select';
import { CsvExport } from '@/components/csv-export';
import { listAgencies, type AgencyRow, type AgencyStatus } from '@/lib/data';
import { date, fcfa, monogram, PLAN } from '@/lib/format';

const PAGE = 25;
const DAY = 86_400_000;
const TABS: [AgencyStatus | '', string][] = [['', 'Toutes'], ['trial', 'Essai'], ['active', 'Actives'], ['grace', 'En grâce'], ['blocked', 'Bloquées'], ['suspended', 'Suspendues']];
const ST: Record<AgencyStatus, string> = { trial: 'cours', active: 'liv', grace: 'aff', blocked: 'ech', suspended: 'ann' };
const PLANTAG = { essentiel: '', pro: 'pro', business: 'biz' } as const;
const country = (c: string) => new Intl.DisplayNames(['fr'], { type: 'region' }).of(c) ?? c;
/** « Baisse » : commandes des 7 derniers jours inférieures de moitié à la semaine d'avant (risque de départ). */
const falling = (a: AgencyRow) => a.ordersPrev7 >= 4 && a.orders7 < a.ordersPrev7 / 2;

function statusLabel(a: AgencyRow) {
  if (a.status === 'trial') return `Essai${a.daysLeft !== null ? ` · ${Math.max(0, a.daysLeft)} j` : ''}`;
  if (a.status === 'grace') return `Grâce${a.endsAt ? ` · J+${Math.max(1, Math.ceil((Date.now() - +new Date(a.endsAt)) / DAY))}` : ''}`;
  return { active: 'Actif', blocked: 'Bloqué', suspended: 'Suspendu' }[a.status];
}

function lastPayment(a: AgencyRow) {
  const x = a.lastPayment;
  if (!x) return '—';
  if (x.status === 'initiated' || x.status === 'pending') return `en attente ${Math.max(1, Math.round((Date.now() - +x.at) / 3_600_000))} h`;
  if (x.status === 'failed') return `échoué · ${fcfa(x.amount, x.currency)}`;
  const today = new Date().toDateString() === new Date(x.at).toDateString();
  return `${today ? "aujourd'hui" : date(x.at, { day: 'numeric', month: 'short' })} · ${fcfa(x.amount, x.currency)}`;
}

/** Filtres de la barre d'outils (hors statut, qui sert aux onglets). */
function applyFilters(all: AgencyRow[], sp: Record<string, string | undefined>) {
  const q = (sp.q ?? '').toLowerCase();
  const since = { '7d': 7, '30d': 30, '90d': 90 }[sp.signup ?? ''];
  return all.filter(
    (a) =>
      (!sp.country || a.country === sp.country) &&
      (!sp.plan || a.plan === sp.plan) &&
      (!sp.activity || (sp.activity === 'active' ? a.orders7 >= 5 : sp.activity === 'low' ? a.orders7 > 0 && a.orders7 < 5 : sp.activity === 'none' ? a.orders7 === 0 : falling(a))) &&
      (!since || +new Date(a.createdAt) > Date.now() - since * DAY) &&
      (!q || [a.name, a.owner, a.email, a.phone, a.city].some((v) => v?.toLowerCase().includes(q))),
  );
}

/** C-05 : liste filtrable (recherche, pays, formule, statut, activité, inscription), export CSV journalisé. */
export default async function Agencies({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const all = await listAgencies();
  const base = applyFilters(all, sp);
  const filtered = base.filter((a) => !sp.status || a.status === sp.status);
  const page = Math.max(1, Number(sp.page) || 1);
  const rows = filtered.slice((page - 1) * PAGE, page * PAGE);
  const qs = (patch: Record<string, string>) => `/agencies?${new URLSearchParams(Object.entries({ ...sp, ...patch }).filter(([, v]) => v) as [string, string][])}`;
  const filtersOn = ['q', 'country', 'plan', 'activity', 'signup', 'status'].some((k) => sp[k]);
  return (
    <>
      <div className="pgh">
        <div>
          <div className="crumb">Pilotage</div>
          <h1>Agences</h1>
          <div className="sub">{all.length} agences inscrites · {all.filter((a) => a.orders7 >= 5).length} actives</div>
        </div>
        <div className="acts">
          <CsvExport
            what="agencies"
            file="koeda-agences"
            rows={filtered.map((a) => ({ Agence: a.name, Ville: a.city, Pays: a.country, Propriétaire: a.owner, 'E-mail': a.email, Formule: PLAN[a.plan], Statut: statusLabel(a), 'Commandes 7 j': a.orders7, Inscription: a.createdAt.slice(0, 10), 'Dernier paiement': lastPayment(a) }))}
          />
        </div>
      </div>
      <div className="toolbar">
        <SearchField placeholder="Nom, propriétaire, e-mail, téléphone" icon={Search01Icon} />
        <ChipSelect param="country" label="Pays" options={[...new Set(all.map((a) => a.country))].sort().map((c) => ({ value: c, label: country(c) }))} />
        <ChipSelect param="plan" label="Formule" options={Object.entries(PLAN).map(([value, label]) => ({ value, label }))} />
        <ChipSelect param="status" label="Statut" options={TABS.slice(1).map(([value, label]) => ({ value, label }))} />
        <ChipSelect param="activity" label="Activité" options={[{ value: 'active', label: '5 commandes et plus en 7 j' }, { value: 'low', label: '1 à 4 commandes en 7 j' }, { value: 'none', label: 'Aucune commande en 7 j' }, { value: 'falling', label: 'En baisse' }]} />
        <ChipSelect param="signup" label="Inscription" icon={Calendar03Icon} options={[{ value: '7d', label: '7 derniers jours' }, { value: '30d', label: '30 derniers jours' }, { value: '90d', label: '90 derniers jours' }]} />
      </div>
      <div className="tabs2">
        {TABS.map(([s, label]) => (
          <Link key={s || 'all'} href={qs({ status: s, page: '' })} aria-current={(sp.status ?? '') === s ? 'page' : undefined}>
            {label} <span className="cnt">{s ? base.filter((a) => a.status === s).length : base.length}</span>
          </Link>
        ))}
      </div>
      {rows.length ? (
        <>
          <div className="card">
            <table className="tbl num">
              <thead>
                <tr><th>Agence</th><th className="hm">Pays</th><th className="hm">Formule</th><th>Statut</th><th className="r hm">Commandes 7 j</th><th className="hm">Dernier paiement</th></tr>
              </thead>
              <tbody>
                {rows.map((a) => (
                  <tr key={a.id}>
                    <td>
                      <Link className="cellag" href={`/agencies/${a.id}`}>
                        <span className="ag-logo" style={{ width: 30, height: 30, fontSize: 9 }} aria-hidden="true">{monogram(a.name)}</span>
                        <div><b>{a.name}</b><div className="muted" style={{ fontSize: 12 }}>{a.city} · {a.owner ?? '—'}</div></div>
                      </Link>
                    </td>
                    <td className="hm"><span className="cc" title={country(a.country)}>{a.country}</span></td>
                    <td className="hm"><span className={`plantag ${PLANTAG[a.plan]}`}>{PLAN[a.plan]}</span></td>
                    <td><span className={`st ${ST[a.status]}`}>{statusLabel(a)}</span></td>
                    <td className="r hm">{a.orders7}{falling(a) && <span className="risk">baisse</span>}</td>
                    <td className="hm">{lastPayment(a)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="pager">
            <span className="muted">{(page - 1) * PAGE + 1} à {Math.min(page * PAGE, filtered.length)} sur {filtered.length}</span>
            <span className="sp" />
            {page > 1 ? <Link className="btn btn-secondary btn-sm" href={qs({ page: String(page - 1) })}>Précédent</Link> : <button className="btn btn-secondary btn-sm" disabled>Précédent</button>}
            {page * PAGE < filtered.length ? <Link className="btn btn-secondary btn-sm" href={qs({ page: String(page + 1) })}>Suivant</Link> : <button className="btn btn-secondary btn-sm" disabled>Suivant</button>}
          </div>
        </>
      ) : (
        <div className="banner info">Aucune agence ne correspond. {filtersOn && <Link className="link" href="/agencies">Effacer les filtres</Link>}</div>
      )}
    </>
  );
}
