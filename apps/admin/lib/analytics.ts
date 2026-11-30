import { schema } from '@koeda/db';
import { and, eq, inArray, isNotNull, sql } from 'drizzle-orm';
import { listAgencies } from './data';
import { getDb } from './db';

// Analytique de la console (C-29, C-30) : uniquement des chiffres calculés sur les données réelles ;
// ce qui n'est pas mesuré (commissions KPay, dépenses d'acquisition, UTM) reste « — ».

const DAY = 86_400_000;
const fcfa = (c: string) => c === 'XAF' || c === 'XOF';
type Pay = { agencyId: string; plan: string; months: number; amount: number; at: number };

/** MRR à une date : chaque agence couverte par un paiement réussi compte pour son prix mensuel. */
export function mrrAt(pays: Pay[], t: number) {
  const by = new Map<string, Pay>();
  for (const p of pays) if (p.at <= t && t < p.at + p.months * 30 * DAY) by.set(p.agencyId, p);
  return new Map([...by].map(([id, p]) => [id, Math.round(p.amount / p.months)]));
}
const total = (m: Map<string, number>) => [...m.values()].reduce((s, x) => s + x, 0);
const monthStart = (y: number, m: number) => Date.UTC(y, m, 1);

export async function loadAnalytics() {
  const { db } = getDb();
  const p = schema.subscriptionPayments;
  const raw = await db.select({ agencyId: p.agencyId, plan: p.plan, months: p.months, amount: p.amount, currency: p.currencyCode, at: p.confirmedAt }).from(p).where(and(eq(p.status, 'succeeded'), isNotNull(p.confirmedAt)));
  const pays: Pay[] = raw.filter((x) => fcfa(x.currency) && x.agencyId).map((x) => ({ ...x, agencyId: x.agencyId!, at: +x.at! })).sort((a, b) => a.at - b.at); // agences effacées exclues
  const now = Date.now();
  const d = new Date();
  const thisMonth = monthStart(d.getUTCFullYear(), d.getUTCMonth());
  const lastMonth = monthStart(d.getUTCFullYear(), d.getUTCMonth() - 1);
  const brut = pays.filter((x) => x.at >= thisMonth).reduce((s, x) => s + x.amount, 0);
  const brutPrev = pays.filter((x) => x.at >= lastMonth && x.at < thisMonth).reduce((s, x) => s + x.amount, 0);
  const usd = raw.filter((x) => !fcfa(x.currency) && x.at && +x.at >= thisMonth).reduce((s, x) => s + x.amount, 0);

  const mNow = mrrAt(pays, now);
  const mPrev = mrrAt(pays, thisMonth - 1);
  const m3 = mrrAt(pays, now - 90 * DAY);
  const series = Array.from({ length: 6 }, (_, i) => {
    const end = i === 5 ? now : monthStart(d.getUTCFullYear(), d.getUTCMonth() - 4 + i) - 1;
    return { label: new Intl.DateTimeFormat('fr', { month: 'short', timeZone: 'UTC' }).format(new Date(end)), value: total(mrrAt(pays, end)) };
  });
  // Mouvements du mois : nouveau, expansion, contraction, perdu, réactivé.
  const everBefore = new Set(pays.filter((x) => x.at < thisMonth).map((x) => x.agencyId));
  const mv = { new: 0, expansion: 0, contraction: 0, lost: 0, reactivated: 0 };
  for (const [id, v] of mNow) {
    const before = mPrev.get(id);
    if (before === undefined) mv[everBefore.has(id) ? 'reactivated' : 'new'] += v;
    else if (v > before) mv.expansion += v - before;
    else if (v < before) mv.contraction -= before - v;
  }
  for (const [id, v] of mPrev) if (!mNow.has(id)) mv.lost -= v;
  // Rétention nette et brute sur 3 mois (agences payantes il y a 3 mois).
  const base = total(m3);
  const kept = [...m3.keys()].reduce((s, id) => s + (mNow.get(id) ?? 0), 0);
  const keptCapped = [...m3].reduce((s, [id, v]) => s + Math.min(v, mNow.get(id) ?? 0), 0);

  // Croissance (C-30)
  const agencies = await listAgencies();
  const o = schema.orders;
  const firsts = await db
    .select({ agencyId: o.agencyId, launched: sql<Date | null>`min(${o.launchedAt})`, delivered: sql<Date | null>`min(${o.closedAt}) filter (where ${o.status} = 'delivered')` })
    .from(o)
    .groupBy(o.agencyId);
  const F = new Map(firsts.map((x) => [x.agencyId, x]));
  const withDriver = new Set((await db.selectDistinct({ id: schema.drivers.agencyId }).from(schema.drivers).where(eq(schema.drivers.status, 'active'))).map((x) => x.id));
  const withStatement = new Set((await db.selectDistinct({ id: schema.statements.agencyId }).from(schema.statements)).map((x) => x.id));
  const paid = new Set(pays.map((x) => x.agencyId));
  const delays = agencies.map((a) => F.get(a.id)?.delivered && (+new Date(F.get(a.id)!.delivered!) - +new Date(a.createdAt)) / DAY).filter((x): x is number => typeof x === 'number' && x >= 0);
  const activeIn = async (days: number) => (await db.selectDistinct({ id: o.agencyId }).from(o).where(sql`${o.launchedAt} >= ${new Date(now - days * DAY)}`)).length;
  const trialEnded = agencies.filter((a) => a.status !== 'trial');
  const ownerAbsent = await ownerLastSeen(agencies.map((a) => a.id));
  const risk = agencies
    .map((a) => {
      const signals: string[] = [];
      if (a.ordersPrev7 >= 4 && a.orders7 < a.ordersPrev7) signals.push(`commandes − ${Math.round((1 - a.orders7 / a.ordersPrev7) * 100)} % sur 7 j`);
      const seen = ownerAbsent.get(a.id);
      if (seen && now - seen > 7 * DAY) signals.push(`propriétaire absent depuis ${Math.round((now - seen) / DAY)} j`);
      if (a.endsAt && +new Date(a.endsAt) > now && +new Date(a.endsAt) < now + 7 * DAY && a.lastPayment?.status !== 'succeeded') signals.push(`échéance dans ${Math.ceil((+new Date(a.endsAt) - now) / DAY)} j, pas de paiement`);
      return { id: a.id, name: a.name, signal: signals.join(' · ') };
    })
    .filter((x) => x.signal);
  // Canaux : réponse « Comment avez-vous connu Koeda ? » et parrainages.
  const q = schema.onboardingQuestions;
  const ans = schema.onboardingAnswers;
  const src = await db.select({ agencyId: ans.agencyId, key: ans.optionKey, options: q.options }).from(ans).innerJoin(q, eq(q.id, ans.questionId)).where(eq(q.key, 'source'));
  const referred = new Set((await db.select({ id: schema.referrals.referredAgencyId }).from(schema.referrals)).map((x) => x.id));
  const channels = new Map<string, { label: string; signed: number; paid: number }>();
  const add = (key: string, label: string, id: string) => {
    const c = channels.get(key) ?? { label, signed: 0, paid: 0 };
    c.signed += 1;
    if (paid.has(id)) c.paid += 1;
    channels.set(key, c);
  };
  for (const id of referred) add('referral', 'Parrainage', id);
  for (const s of src) if (!referred.has(s.agencyId)) add(s.key, (s.options as { key: string; label: { fr: string } }[]).find((x) => x.key === s.key)?.label.fr ?? s.key, s.agencyId);

  return {
    revenue: { brut, brutPrev, usd, mrr: total(mNow), mrrPrev: total(mPrev), series, mv, nrr: base ? Math.round((kept / base) * 100) : null, grr: base ? Math.round((keptCapped / base) * 100) : null, arpa: mNow.size ? Math.round(total(mNow) / mNow.size) : null },
    growth: {
      delay: delays.length ? delays.reduce((s, x) => s + x, 0) / delays.length : null,
      active: { day: await activeIn(1), week: await activeIn(7), month: await activeIn(30) },
      conversion: trialEnded.length ? Math.round((trialEnded.filter((a) => paid.has(a.id)).length / trialEnded.length) * 100) : null,
      funnel: [
        ['Compte créé', agencies.length],
        ['Premier livreur activé', agencies.filter((a) => withDriver.has(a.id)).length],
        ['Première commande lancée', agencies.filter((a) => F.get(a.id)?.launched).length],
        ['Première commande livrée', agencies.filter((a) => F.get(a.id)?.delivered).length],
        ['Premier relevé envoyé', agencies.filter((a) => withStatement.has(a.id)).length],
        ['Premier paiement', agencies.filter((a) => paid.has(a.id)).length],
      ] as [string, number][],
      risk,
      channels: [...channels.values()].sort((a, b) => b.signed - a.signed),
    },
  };
}

/** Dernière connexion du propriétaire de chaque agence (ms). */
async function ownerLastSeen(ids: string[]) {
  if (!ids.length) return new Map<string, number>();
  const s = schema.session;
  const m = schema.members;
  const rows = await getDb().db.select({ agencyId: m.agencyId, at: sql<Date | null>`max(${s.updatedAt})` }).from(m).innerJoin(s, eq(s.userId, m.userId)).where(and(eq(m.isOwner, true), inArray(m.agencyId, ids))).groupBy(m.agencyId);
  return new Map(rows.filter((x) => x.at).map((x) => [x.agencyId, +new Date(x.at!)]));
}
