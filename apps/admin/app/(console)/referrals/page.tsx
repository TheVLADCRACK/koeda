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
          <p className="sub">Une agence invite une agence : {REFERRED_BONUS_DAYS} jours d&apos;essai en plus pour la filleule, {REFERRER_DAYS} jours pour la marraine au premier paiement.</p>
        </div>
      </div>
      <div className="kpis">
        <div className="kpi2"><div className="t">Inscriptions par parrainage</div><div className="v num">{tot?.signed ?? 0}</div><div className="d muted">{share} % des inscriptions</div></div>
        <div className="kpi2"><div className="t">Filleules abonnées</div><div className="v num">{tot?.paid ?? 0}</div><div className="d muted">{tot?.signed ? Math.round((tot.paid / tot.signed) * 100) : 0} % de conversion</div></div>
        <div className="kpi2"><div className="t">Jours offerts aux marraines</div><div className="v num">{tot?.days ?? 0}</div></div>
        <div className="kpi2"><div className="t">Plafond par an et par agence</div><div className="v num">{REFERRAL_CAP_DAYS} j</div><div className="d muted">lien retenu 60 jours</div></div>
      </div>
      <section className="card" style={{ overflowX: 'auto' }}>
        <div className="card-h"><h2>Meilleures marraines</h2></div>
        {top.length ? (
          <table className="tbl num">
            <thead><tr><th>Agence</th><th className="r">Inscrites</th><th className="r">Abonnées</th><th className="r">Jours gagnés</th></tr></thead>
            <tbody>
              {top.map((t) => (
                <tr key={t.id}><td><Link href={`/agencies/${t.id}?tab=subscription`}><b>{t.name}</b></Link></td><td className="r">{t.signed}</td><td className="r">{t.paid}</td><td className="r">{t.days}</td></tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="muted card-b">Aucun parrainage pour l&apos;instant.</p>
        )}
      </section>
    </>
  );
}
