import { InformationCircleIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import Link from 'next/link';
import { Recheck, RestoreKpay, RoutingMode } from '@/components/payment-routing';
import { billingSummary, listAgencies, openPayments, paymentControl } from '@/lib/data';
import { PAY_STATUS } from '@/lib/format';
import { requireAdmin } from '@/lib/guard';

const PAYST: Record<string, string> = { initiated: 'cours', pending: 'aff', succeeded: 'liv', failed: 'ech', cancelled: 'ann' };
const PROVIDER = { kpay: 'KPay', saspay: 'SasPay' } as const;
const future = (d: Date | null) => (d && +d > Date.now() ? d : null);
const hm = (d: Date) => new Intl.DateTimeFormat('fr', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Douala' }).format(d);

/**
 * C-14 : contrôle des paiements (KPay en priorité, SasPay en relais depuis le 30/11). Le worker relit chez le
 * prestataire les paiements en attente ; chaque correction passe par sa réponse, jamais par une saisie.
 */
export default async function PaymentsControl() {
  const admin = await requireAdmin();
  const [agencies, payments, ctl] = await Promise.all([listAgencies(), openPayments(), paymentControl()]);
  const { stuck } = billingSummary(payments, agencies);
  const mismatches = payments.filter((x) => x.failure === 'mismatch');
  const checked = payments.reduce<Date | null>((m, x) => (x.checkedAt && (!m || x.checkedAt > m) ? x.checkedAt : m), null);
  const down = future(ctl.routing.kpayDownUntil);
  const rows = [...mismatches.map((x) => ({ ...x, kind: 'Montant ou paiement différent chez le prestataire' })), ...stuck.map((x) => ({ ...x, kind: 'Bloqué en attente > 24 h' }))];
  return (
    <>
      <div className="pgh">
        <div>
          <div className="crumb"><Link className="link" href="/billing?tab=payments">Revenus</Link></div>
          <h1>Contrôle des paiements</h1>
          <div className="sub">KPay en priorité, SasPay en relais · dernière relecture : {checked ? hm(checked) : 'aucune'}</div>
        </div>
        <div className="acts"><Recheck primary /></div>
      </div>
      <div className="kpis k3">
        <div className="kpi2"><div className="t">Écarts</div><div className="v num">{ctl.mismatch}</div><div className={`d ${ctl.mismatch ? 'down' : 'muted'} num`}>montant ou paiement différent · 30 j</div></div>
        <div className="kpi2"><div className="t">Bloqués en attente</div><div className="v num">{stuck.length}</div><div className="d muted num">depuis plus de 24 h</div></div>
        <div className="kpi2"><div className="t">Webhooks refusés</div><div className="v num">{ctl.refused}</div><div className={`d ${ctl.refused ? 'down' : 'muted'} num`}>30 derniers jours</div></div>
      </div>
      <div style={{ height: 16 }} />
      <div className="card">
        <div className="card-h"><h3>Aiguillage</h3><span className="cap" style={{ margin: 0 }}>réussis sur 30 j : KPay {ctl.split.kpay} · SasPay {ctl.split.saspay}</span></div>
        <div style={{ padding: '12px 16px', display: 'grid', gap: 10 }}>
          <RoutingMode mode={ctl.routing.mode} canWrite={admin.role === 'super_admin'} />
          <p className="muted" style={{ fontSize: 13, margin: 0 }}>
            Automatique : KPay dans ses 12 pays, SasPay ailleurs et dès que KPay tombe en panne (3 pannes en 5 minutes : SasPay passe devant pendant 10 minutes). L&apos;agence ne voit jamais le prestataire.
          </p>
          {down && (
            <div className="banner warn" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span className="grow">KPay en panne jusqu&apos;à {hm(down)}{ctl.routing.kpayDownReason ? ` · ${ctl.routing.kpayDownReason}` : ''} : les paiements passent par SasPay.</span>
              {admin.role === 'super_admin' && <RestoreKpay />}
            </div>
          )}
          {ctl.routing.updatedBy && <span className="muted" style={{ fontSize: 12 }}>Modifié par {ctl.routing.updatedBy} · {hm(ctl.routing.updatedAt)}</span>}
        </div>
      </div>
      <div style={{ height: 16 }} />
      <div className="card">
        <div className="card-h"><h3>À traiter</h3></div>
        {rows.length ? (
          <table className="tbl num">
            <thead><tr><th>Écart</th><th>Agence</th><th className="hm">Référence</th><th>Prestataire</th><th className="hm">Chez nous</th><th className="r" aria-label="Action" /></tr></thead>
            <tbody>
              {rows.map((x) => (
                <tr key={`${x.kind}-${x.id}`}>
                  <td>{x.kind}</td>
                  <td><Link href={`/agencies/${x.agencyId}?tab=payments`}>{x.agency}</Link></td>
                  <td className="hm">{x.ref ?? '—'}</td>
                  <td>{PROVIDER[x.provider]}{x.checkedAt ? <span className="muted"> · relu {hm(x.checkedAt)}</span> : <span className="muted"> · non relu</span>}</td>
                  <td className="hm"><span className={`st ${PAYST[x.status] ?? ''}`}>{PAY_STATUS[x.status]?.[0] ?? x.status}</span></td>
                  <td className="r">{x.status === 'pending' ? <Recheck id={x.id} /> : null}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="banner ok" style={{ margin: 12 }}>Tout concorde avec les prestataires sur les 30 derniers jours.</div>
        )}
      </div>
      <div className="banner info" style={{ marginTop: 16 }}><HugeiconsIcon icon={InformationCircleIcon} className="ico ic-in" /> La relecture applique la réponse du prestataire et la trace. Un paiement n&apos;est jamais modifié à la main.</div>
    </>
  );
}
