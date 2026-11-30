import { Search01Icon } from '@hugeicons/core-free-icons';
import { AccountMenu } from '@/components/account-menu';
import { ChipSelect, SearchField } from '@/components/chip-select';
import { listAccounts, type AccountRow } from '@/lib/data';
import { requireAdmin } from '@/lib/guard';

const PAGE = 50;
const KIND = { owner: 'Propriétaires', member: 'Employés', partner: 'Partenaires', driver: 'Livreurs' } as const;
function when(iso: string | null) {
  if (!iso) return '—';
  const m = Math.round((Date.now() - +new Date(iso)) / 60_000);
  if (m < 60) return `il y a ${Math.max(1, m)} min`;
  const d = new Date(iso);
  const hm = new Intl.DateTimeFormat('fr', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Douala' }).format(d).replace(':', ' h ');
  const days = Math.floor((Date.now() - +d) / 86_400_000);
  return days < 1 && new Date().getDate() === d.getDate() ? `aujourd'hui ${hm}` : days < 2 ? `hier ${hm}` : `il y a ${days} jours`;
}
function select(all: AccountRow[], sp: Record<string, string | undefined>) {
  const q = (sp.q ?? '').toLowerCase();
  return all.filter((x) => (!sp.kind || x.kind === sp.kind) && (!sp.agency || x.agencies.some((a) => a.id === sp.agency)) && (!q || [x.name, x.contact].some((v) => v.toLowerCase().includes(q))));
}

/** C-11 : tous les comptes de connexion, lecture seule ; « Déconnecter » pour les incidents de sécurité (journalisé). */
export default async function Accounts({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const admin = await requireAdmin();
  const all = await listAccounts();
  const rows = select(all, sp);
  const page = Math.max(1, Number(sp.page) || 1);
  const agencies = [...new Map(all.flatMap((x) => x.agencies).map((a) => [a.id, a])).values()].sort((x, y) => x.name.localeCompare(y.name));
  return (
    <>
      <div className="pgh">
        <div>
          <div className="crumb">Pilotage</div>
          <h1>Comptes</h1>
          <div className="sub">Tous les comptes de connexion : propriétaires, employés, livreurs, partenaires</div>
        </div>
      </div>
      <div className="toolbar">
        <SearchField placeholder="Nom, e-mail ou téléphone" icon={Search01Icon} />
        <ChipSelect param="kind" label="Type" options={Object.entries(KIND).map(([value, label]) => ({ value, label }))} />
        <ChipSelect param="agency" label="Agence" options={agencies.map((a) => ({ value: a.id, label: a.name }))} />
      </div>
      <div className="card">
        {rows.length ? (
          <table className="tbl num">
            <thead><tr><th>Compte</th><th className="hm">Type</th><th>Agence</th><th className="hm">Dernière connexion</th><th className="r hm">Sessions</th><th className="r" aria-label="Actions" /></tr></thead>
            <tbody>
              {rows.slice((page - 1) * PAGE, page * PAGE).map((x) => (
                <tr key={x.key}>
                  <td><b>{x.name}</b><div className="muted" style={{ fontSize: 12 }}>{x.contact}</div></td>
                  <td className="hm">{x.role}</td>
                  <td>{x.agencies.map((a) => a.name).join(', ')}</td>
                  <td className="hm">{when(x.lastAt)}</td>
                  <td className="r hm">{x.sessions}</td>
                  <td className="r"><AccountMenu kind={x.kind === 'driver' ? 'driver' : 'user'} id={x.id} name={x.name} agencyId={x.agencies[0]?.id ?? null} canRevoke={admin.role === 'super_admin' && x.sessions > 0} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="muted" style={{ padding: '12px 16px', margin: 0 }}>Aucun compte ne correspond.</p>
        )}
      </div>
    </>
  );
}
