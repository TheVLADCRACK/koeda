import { callingCode, DURATIONS, PLANS, TRIAL_DAYS } from '@koeda/core';
import { schema } from '@koeda/db';
import { asc, desc, eq } from 'drizzle-orm';
import { PriceCell } from '@/components/ops-actions';
import { getDb } from '@/lib/db';
import { date } from '@/lib/format';
import { requireAdmin } from '@/lib/guard';

const PLAN = { essentiel: 'Essentiel', pro: 'Pro', business: 'Business' } as const;
const country = (c: string) => new Intl.DisplayNames(['fr'], { type: 'region' }).of(c) ?? c;
const today = () => new Date().toISOString().slice(0, 10);

/** C-24 : prix mensuels par zone monétaire (un prix par devise, appliqué à chaque pays de la zone), règles, historique. */
export default async function Prices() {
  const admin = await requireAdmin();
  const { db } = getDb();
  const pp = schema.planPrices;
  const history = await db.select().from(pp).orderBy(desc(pp.validFrom), asc(pp.currencyCode), asc(pp.plan));
  const current = (plan: string, cur: string) => history.find((h) => h.plan === plan && h.currencyCode === cur && h.validFrom <= today())?.monthly ?? 0;
  const zones = await db.select({ code: schema.countries.code, currency: schema.countries.currencyCode }).from(schema.countries).where(eq(schema.countries.currencyCode, 'XAF'));
  const uemoa = await db.select({ code: schema.countries.code }).from(schema.countries).where(eq(schema.countries.currencyCode, 'XOF'));
  const changes = await db.select().from(schema.adminAudit).where(eq(schema.adminAudit.kind, 'price.changed')).orderBy(desc(schema.adminAudit.createdAt)).limit(20);
  const isSuper = admin.role === 'super_admin';
  const rows = [
    ...zones.map((z) => ({ code: z.code, cur: 'XAF' as const })),
    ...uemoa.map((z) => ({ code: z.code, cur: 'XOF' as const })),
  ].sort((a, b) => country(a.code).localeCompare(country(b.code), 'fr'));
  return (
    <>
      <div className="sec">
        <h3>Prix mensuels par pays</h3>
        <div className="sd">Un changement ne s&apos;applique qu&apos;aux nouveaux paiements. Un abonnement en cours garde son prix. Le prix est fixé par devise : il vaut pour tous les pays de la zone (CEMAC en XAF, UEMOA en XOF) ; ailleurs, carte KPay en XAF.</div>
        <table className="tbl num">
          <thead><tr><th>Pays</th><th className="hm">Devise</th>{PLANS.map((p) => <th key={p} className="r">{PLAN[p]}</th>)}</tr></thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.code}>
                <td><span className="cc">{r.code}</span> {country(r.code)} <span className="muted num" style={{ fontSize: 12 }}>+{callingCode(r.code)}</span></td>
                <td className="hm">{r.cur}</td>
                {PLANS.map((p) => (
                  <td key={p} className="r">{rows.findIndex((x) => x.cur === r.cur) === i ? <PriceCell plan={p} currency={r.cur} value={current(p, r.cur)} canWrite={isSuper} /> : <span className="num muted">{current(p, r.cur).toLocaleString('fr')}</span>}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="sec">
        <h3>Règles</h3>
        <div className="sd">Valeurs fixées dans le code (packages/core) ; les variables d&apos;environnement ne servent que de valeurs de départ.</div>
        <div className="rowx"><div className="grow">Remise du paiement annuel</div><div className="input num" style={{ width: 120 }}>20 %</div></div>
        <div className="rowx"><div className="grow">Durées proposées</div><div className="reasons" style={{ margin: 0 }}>{DURATIONS.map((d) => <span key={d} className="on3">{d} mois</span>)}</div></div>
        <div className="rowx"><div className="grow">Durée de l&apos;essai</div><div className="input num" style={{ width: 120 }}>{TRIAL_DAYS} jours</div></div>
        <div className="rowx"><div className="grow">Délai de grâce avant blocage</div><div className="input num" style={{ width: 120 }}>7 jours</div></div>
        <div className="rowx"><div className="grow">Frais de paiement répercutés à l&apos;agence</div><div className="input num" style={{ width: 120 }}>0 %</div></div>
      </div>
      <div className="sec">
        <h3>Historique</h3>
        <div className="sd">Lu dans le journal des actions.</div>
        {changes.length ? (
          <table className="tbl num">
            <thead><tr><th>Date</th><th>Changement</th><th className="hm">Par</th></tr></thead>
            <tbody>
              {changes.map((c) => {
                const d = c.data as { plan?: keyof typeof PLAN; currency?: string; monthly?: number };
                return <tr key={c.id}><td>{date(c.createdAt, { day: 'numeric', month: 'short' })}</td><td>{d.plan ? PLAN[d.plan] : '—'} · {d.currency} : {d.monthly?.toLocaleString('fr')}</td><td className="hm">{c.actorName}</td></tr>;
              })}
            </tbody>
          </table>
        ) : (
          <p className="muted" style={{ margin: 0, fontSize: 13 }}>Prix de lancement, aucun changement depuis.</p>
        )}
      </div>
    </>
  );
}
