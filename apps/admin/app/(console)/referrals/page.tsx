import { REFERRAL_CAP_DAYS, REFERRED_BONUS_DAYS, REFERRER_DAYS } from '@koeda/core';
import { schema } from '@koeda/db';
import { count, desc, eq, sql } from 'drizzle-orm';
import Link from 'next/link';
import { getDb } from '@/lib/db';
import { requireAdmin } from '@/lib/guard';

/** C-15 : parrainage d'agences ; aucune récompense avant un paiement confirmé par KPay. */
export default async function Referrals() {
  await requireAdmin();
  const { db } = getDb();
  const r = schema.referrals;
  const [tot] = await db.select({ signed: count(), paid: sql<number>`count(${r.rewardedAt})::int`, days: sql<number>`coalesce(sum(${r.daysEarned}), 0)::int` }).from(r);
  const [agencies] = await db.select({ n: count() }).from(schema.agencies);
  const top = await db
    .select({ id: schema.agencies.id, name: schema.agencies.name, signed: count(), paid: sql<number>`count(${r.rewardedAt})::int`, days: sql<number>`coalesce(sum(${r.daysEarned}), 0)::int` })
    .from(r)
    .innerJoin(schema.agencies, eq(schema.agencies.id, r.referrerAgencyId))
    .groupBy(schema.agencies.id)
    .orderBy(desc(sql`count(*)`))
    .limit(20);
  const share = agencies?.n ? Math.round(((tot?.signed ?? 0) / agencies.n) * 100) : 0;
  return (
    <>
      <div className="pgh">
        <div>
          <div className="crumb">Revenus</div>
          <h1>Parrainage</h1>
          <div className="sub">Une agence invite une agence : {REFERRED_BONUS_DAYS} jours d&apos;essai en plus pour la filleule, {REFERRER_DAYS} jours pour la marraine au premier paiement</div>
        </div>
      </div>
      <div className="kpis">
        <div className="kpi2"><div className="t">Inscriptions par parrainage</div><div className="v num">{tot?.signed ?? 0}</div><div className="d muted num">{share} % des inscriptions</div></div>
        <div className="kpi2"><div className="t">Filleules abonnées</div><div className="v num">{tot?.paid ?? 0}</div><div className="d up num">{tot?.signed ? Math.round((tot.paid / tot.signed) * 100) : 0} % de conversion</div></div>
        <div className="kpi2"><div className="t">Jours offerts aux marraines</div><div className="v num">{tot?.days ?? 0}</div><div className="d muted num">{tot?.paid ?? 0} récompenses</div></div>
        <div className="kpi2"><div className="t">Refusés (auto-parrainage)</div><div className="v num muted">—</div><div className="d muted num">pas encore comptés</div></div>
      </div>
      <div className="lgrid" style={{ marginTop: 16 }}>
        <div className="card">
          <div className="card-h"><h3>Meilleures marraines</h3></div>
          {top.length ? (
            <table className="tbl num">
              <thead><tr><th>Agence</th><th className="r">Inscrites</th><th className="r">Abonnées</th><th className="r">Jours gagnés</th></tr></thead>
              <tbody>
                {top.map((t) => (
                  <tr key={t.id}><td><Link href={`/agencies/${t.id}?tab=subscription`}>{t.name}</Link></td><td className="r">{t.signed}</td><td className="r">{t.paid}</td><td className="r">{t.days}</td></tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="muted" style={{ padding: '12px 16px', margin: 0 }}>Aucun parrainage pour l&apos;instant.</p>
          )}
        </div>
        <div className="card">
          <div className="card-h"><h3>Réglages</h3></div>
          <div style={{ padding: '14px 16px' }}>
            {[["Jours d'essai en plus pour la filleule", REFERRED_BONUS_DAYS], ['Jours gagnés par la marraine', REFERRER_DAYS], ['Plafond par an et par agence', REFERRAL_CAP_DAYS], ['Durée du lien retenu', 60]].map(([l, v]) => (
              <div key={l} className="rowx"><div className="grow">{l}</div><div className="input num" style={{ width: 110 }}>{v} jours</div></div>
            ))}
            <p className="muted" style={{ fontSize: 12, margin: '10px 0 0' }}>Valeurs fixées dans le code ; un changement ne s&apos;applique qu&apos;aux nouveaux parrainages.</p>
          </div>
        </div>
      </div>
    </>
  );
}
