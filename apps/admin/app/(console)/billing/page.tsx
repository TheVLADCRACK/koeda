import { Calendar03Icon } from '@hugeicons/core-free-icons';
import Link from 'next/link';
import { ChipSelect } from '@/components/chip-select';
import { CsvExport } from '@/components/csv-export';
import { TrialBatch } from '@/components/trial-batch';
import { billingSummary, listAgencies, openPayments, subscriptionOrigins, type AgencyRow } from '@/lib/data';
import { date, fcfa, PAY_STATUS, PLAN } from '@/lib/format';
import { requireAdmin } from '@/lib/guard';

const DAY = 86_400_000;
const ST = { trial: 'cours', active: 'liv', grace: 'aff', blocked: 'ech', suspended: 'ann' } as const;
const PAYST: Record<string, string> = { initiated: 'cours', pending: 'aff', succeeded: 'liv', failed: 'ech', cancelled: 'ann' };
const METHOD: Record<string, string> = { orange: 'Orange Money', mtn: 'MTN MoMo', card: 'Carte' };
const FAIL: Record<string, string> = { insufficient_funds: 'solde insuffisant', cancelled: 'annulé par le client', timeout: 'délai dépassé' };
type Payment = Awaited<ReturnType<typeof openPayments>>[number];
const when = (d: Date) => date(d, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).replace(':', ' h ').replace(',', '');
const waitH = (d: Date) => Math.max(1, Math.round((Date.now() - +d) / 3_600_000));
const fcfaLike = (c: string) => c === 'XAF' || c === 'XOF';

function statusLabel(a: AgencyRow) {
  if (a.status === 'trial') return `Essai${a.daysLeft !== null ? ` · ${Math.max(0, a.daysLeft)} j` : ''}`;
  if (a.status === 'grace') return `Grâce${a.endsAt ? ` · J+${Math.max(1, Math.ceil((Date.now() - +new Date(a.endsAt)) / DAY))}` : ''}`;
  return { active: 'Actif', blocked: 'Bloqué', suspended: 'Suspendu' }[a.status];
}
const payLabel = (x: Payment) => (x.status === 'pending' || (x.status === 'initiated' && +x.at < Date.now() - DAY) ? `${PAY_STATUS[x.status]?.[0]} · ${waitH(x.at)} h` : (PAY_STATUS[x.status]?.[0] ?? x.status));
function filterPayments(all: Payment[], sp: Record<string, string | undefined>) {
  return all.filter((x) => (!sp.status || x.status === sp.status) && (!sp.currency || x.currency === sp.currency) && (!sp.method || x.method === sp.method) && (!sp.month || x.at.toISOString().slice(0, 7) === sp.month));
}
function subsKpis(agencies: AgencyRow[]) {
  const by = (s: string) => agencies.filter((a) => a.status === s);
  const soon = by('trial').filter((a) => a.endsAt && +new Date(a.endsAt) < Date.now() + 7 * DAY).length;
  return { by, soon, plans: (['essentiel', 'pro', 'business'] as const).map((p) => `${by('active').filter((a) => a.plan === p).length} ${PLAN[p]}`).join(' · ') };
}

/** C-12 / C-13 : abonnements (prolonger l'essai en lot, offrir des jours), paiements. Aucun paiement manuel. */
export default async function Billing({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const tab = sp.tab === 'payments' ? 'payments' : 'subs';
  const admin = await requireAdmin();
  const [agencies, payments, origins] = await Promise.all([listAgencies(), openPayments(), subscriptionOrigins()]);
  const { fcfa30, waiting, stuck, failed, soon } = billingSummary(payments, agencies);
  const k = subsKpis(agencies);
  const other = payments.filter((x) => x.status === 'succeeded' && !fcfaLike(x.currency));
  const otherCur = [...new Set(other.map((x) => x.currency))];
  const fails = Object.entries(failed.reduce<Record<string, number>>((acc, x) => ((acc[x.failure ?? '—'] = (acc[x.failure ?? '—'] ?? 0) + 1), acc), {})).sort((x, y) => y[1] - x[1]);
  const rows = filterPayments(payments, sp);
  const months = [...new Set(payments.map((x) => x.at.toISOString().slice(0, 7)))];
  return (
    <>
      <div className="pgh">
        <div>
          <div className="crumb">Revenus</div>
          <h1>Abonnements et paiements</h1>
        </div>
        {tab === 'payments' && (
          <div className="acts">
            <CsvExport what="payments" file="koeda-paiements" rows={rows.map((x) => ({ Date: x.at.toISOString().slice(0, 16).replace('T', ' '), Agence: x.agency, Formule: `${PLAN[x.plan]} ${x.months} mois`, Montant: x.amount, Devise: x.currency, Moyen: METHOD[x.method] ?? x.method, Référence: x.ref, Statut: PAY_STATUS[x.status]?.[0] ?? x.status }))} />
          </div>
        )}
      </div>
      <div className="tabs2">
        <Link href="/billing" aria-current={tab === 'subs' ? 'page' : undefined}>Abonnements</Link>
        <Link href="/billing?tab=payments" aria-current={tab === 'payments' ? 'page' : undefined}>Paiements</Link>
      </div>

      {tab === 'subs' && (
        <>
          <div className="kpis k5">
            <Link className="kpi2" href="/agencies?status=trial"><div className="t">Essais</div><div className="v num">{k.by('trial').length}</div><div className="d muted num">{k.soon} finissent dans 7 jours</div></Link>
            <Link className="kpi2" href="/agencies?status=active"><div className="t">Actifs</div><div className="v num">{k.by('active').length}</div><div className="d muted num">{k.plans}</div></Link>
            <Link className="kpi2" href="/agencies?status=grace"><div className="t">En grâce</div><div className="v num">{k.by('grace').length}</div><div className="d down num">7 jours avant blocage</div></Link>
            <Link className="kpi2" href="/agencies?status=blocked"><div className="t">Bloqués</div><div className="v num">{k.by('blocked').length}</div><div className="d muted num">dont {k.by('blocked').filter((a) => !a.lastPayment).length} essais non convertis</div></Link>
            <div className="kpi2"><div className="t">Échéances · 7 j</div><div className="v num">{soon}</div><div className="d muted num">abonnements à renouveler</div></div>
          </div>
          <TrialBatch
            canWrite={admin.role === 'super_admin'}
            rows={agencies
              .filter((a) => a.status !== 'suspended')
              .sort((x, y) => (x.endsAt ?? '').localeCompare(y.endsAt ?? ''))
              .map((a) => ({ id: a.id, name: a.name, city: a.city, plan: a.plan, planLabel: PLAN[a.plan], status: statusLabel(a), st: ST[a.status], trial: a.status === 'trial', endsAt: a.endsAt, end: a.endsAt ? date(a.endsAt, { day: 'numeric', month: 'short' }) : '—', origin: origins.get(a.id) ?? '—' }))}
          />
        </>
      )}

      {tab === 'payments' && (
        <>
          <div className="kpis">
            <div className="kpi2"><div className="t">Encaissé · 30 j</div><div className="v num">{fcfa(fcfa30)}</div><div className="d up num">FCFA · réussis seulement</div></div>
            <div className="kpi2"><div className="t">Encaissé · {otherCur[0] ?? 'autres devises'}</div><div className="v num">{other.length ? fcfa(other.filter((x) => x.currency === otherCur[0]).reduce((s, x) => s + x.amount, 0), otherCur[0]) : '—'}</div><div className="d muted num">non additionné aux FCFA</div></div>
            <Link className="kpi2" href="/billing/control"><div className="t">En attente</div><div className="v num">{waiting.length}</div><div className={`d ${stuck.length ? 'down' : 'muted'} num`}>dont {stuck.length} depuis plus de 24 h</div></Link>
            <div className="kpi2"><div className="t">Échoués</div><div className="v num">{failed.length}</div><div className="d muted num">{fails[0] && fails[0][0] !== '—' ? `${FAIL[fails[0][0]] ?? fails[0][0]} surtout` : '30 derniers jours'}</div></div>
          </div>
          <div className="toolbar" style={{ marginTop: 12 }}>
            <ChipSelect param="status" label="Statut" options={Object.entries(PAY_STATUS).map(([value, [label]]) => ({ value, label }))} />
            <ChipSelect param="currency" label="Devise" options={[...new Set(payments.map((x) => x.currency))].map((c) => ({ value: c, label: fcfaLike(c) ? `${c} (FCFA)` : c }))} />
            <ChipSelect param="method" label="Moyen" options={Object.entries(METHOD).map(([value, label]) => ({ value, label }))} />
            <ChipSelect param="month" label="Mois" icon={Calendar03Icon} options={months.map((m) => ({ value: m, label: new Intl.DateTimeFormat('fr', { month: 'long', year: 'numeric' }).format(new Date(`${m}-15`)) }))} />
          </div>
          <div className="card">
            {rows.length ? (
              <table className="tbl num">
                <thead><tr><th>Date</th><th>Agence</th><th className="hm">Formule</th><th className="r">Montant</th><th className="hm">Moyen</th><th className="hm">Référence</th><th>Statut</th></tr></thead>
                <tbody>
                  {rows.map((x) => (
                    <tr key={x.id}>
                      <td>{when(x.at)}</td>
                      <td><Link href={`/agencies/${x.agencyId}?tab=payments`}>{x.agency}</Link></td>
                      <td className="hm">{PLAN[x.plan]} · {x.months} mois</td>
                      <td className="r">{fcfa(x.amount, x.currency)}</td>
                      <td className="hm">{METHOD[x.method] ?? x.method}{fcfaLike(x.currency) ? '' : ` · ${x.currency}`}</td>
                      <td className="hm">{x.ref ?? '—'}</td>
                      <td><span className={`st ${PAYST[x.status] ?? ''}`}>{payLabel(x)}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="banner info" style={{ margin: 12 }}>Pas encore de paiement sur cette période.</div>
            )}
          </div>
        </>
      )}
    </>
  );
}
