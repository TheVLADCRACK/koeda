import { subscriptionState, type Subscription } from '@koeda/core';
import { schema } from '@koeda/db';
import { and, count, desc, eq, gte, ilike, inArray, isNull, lt, or, sql, sum } from 'drizzle-orm';
import { getDb } from './db';

// Lectures de la console (rôle koeda_admin_ops) : colonnes autorisées seulement, jamais les clients finaux.

const DAY = 86_400_000;
const { agencies: a, subscriptions: s, subscriptionPayments: p, members: m, user: u, orders: o } = schema;

export type Period = 'today' | '7d' | '30d' | '12m' | 'all';
export const PERIODS: Record<Period, string> = { today: "Aujourd'hui", '7d': '7 j', '30d': '30 j', '12m': '12 mois', all: 'Depuis le lancement' };
export function periodRange(p: Period, now = Date.now()) {
  const len = { today: DAY, '7d': 7 * DAY, '30d': 30 * DAY, '12m': 365 * DAY, all: now }[p];
  return { from: new Date(now - len), prev: new Date(now - 2 * len) };
}

const toSub = (r: typeof s.$inferSelect): Subscription => ({
  plan: r.plan,
  trialEndsAt: +r.trialEndsAt,
  paidUntil: r.paidUntil ? +r.paidUntil : null,
  lastMonths: r.lastMonths,
  nextPlan: r.nextPlan,
  nextPlanAt: r.nextPlanAt ? +r.nextPlanAt : null,
});

export type AgencyStatus = 'trial' | 'active' | 'grace' | 'blocked' | 'suspended';
export const STATUS_LABEL: Record<AgencyStatus, string> = { trial: 'Essai', active: 'Actif', grace: 'Grâce', blocked: 'Bloqué', suspended: 'Suspendu' };

/** Toutes les agences avec propriétaire, statut calculé, commandes lancées en 7 j et dernier paiement. */
export async function listAgencies() {
  const { db } = getDb();
  const rows = await db
    .select({ id: a.id, name: a.name, city: a.city, country: a.countryCode, currency: a.currencyCode, prefix: a.orderPrefix, createdAt: a.createdAt, sub: s, owner: u.name, email: u.email, phone: u.phone })
    .from(a)
    .leftJoin(s, eq(s.agencyId, a.id))
    .leftJoin(m, and(eq(m.agencyId, a.id), eq(m.isOwner, true)))
    .leftJoin(u, eq(u.id, m.userId))
    .orderBy(desc(a.createdAt));
  const week = new Date(Date.now() - 7 * DAY);
  const orders = await db.select({ agencyId: o.agencyId, n: count() }).from(o).where(gte(o.launchedAt, week)).groupBy(o.agencyId);
  const lastPaid = await db
    .selectDistinctOn([p.agencyId], { agencyId: p.agencyId, at: p.createdAt, amount: p.amount, currency: p.currencyCode, status: p.status })
    .from(p)
    .orderBy(p.agencyId, desc(p.createdAt));
  const suspended = new Set((await db.select({ id: schema.suspensions.agencyId }).from(schema.suspensions)).map((x) => x.id));
  const now = Date.now();
  return rows.map((r) => {
    const st = r.sub ? subscriptionState(toSub(r.sub), now) : null;
    const status: AgencyStatus = suspended.has(r.id) ? 'suspended' : (st?.status ?? 'trial');
    return {
      id: r.id,
      name: r.name,
      city: r.city,
      country: r.country,
      prefix: r.prefix,
      createdAt: r.createdAt.toISOString(),
      owner: r.owner,
      email: r.email,
      phone: r.phone,
      plan: st?.plan ?? 'pro',
      status,
      daysLeft: st?.daysLeft ?? null,
      endsAt: st ? new Date(st.endsAt).toISOString() : null,
      orders7: orders.find((x) => x.agencyId === r.id)?.n ?? 0,
      lastPayment: lastPaid.find((x) => x.agencyId === r.id) ?? null,
    };
  });
}
export type AgencyRow = Awaited<ReturnType<typeof listAgencies>>[number];

/** Vue d'ensemble (C-03) : indicateurs de la période et de la précédente, alertes, activité récente. */
export async function loadOverview(period: Period) {
  const { db } = getDb();
  const { from, prev } = periodRange(period);
  const all = await listAgencies();
  const signups = (f: Date, t: Date) => all.filter((x) => new Date(x.createdAt) >= f && new Date(x.createdAt) < t).length;
  const now = new Date();
  const revenue = async (f: Date, t: Date) =>
    (await db.select({ cur: p.currencyCode, total: sum(p.amount).mapWith(Number) }).from(p).where(and(eq(p.status, 'succeeded'), gte(p.confirmedAt, f), lt(p.confirmedAt, t))).groupBy(p.currencyCode)).filter((x) => x.cur === 'XAF' || x.cur === 'XOF').reduce((acc, x) => acc + (x.total ?? 0), 0); // XAF + XOF additionnés sous « FCFA » (même valeur)
  const delivered = async (f: Date, t: Date) => (await db.select({ n: count() }).from(o).where(and(eq(o.status, 'delivered'), gte(o.closedAt, f), lt(o.closedAt, t))))[0]?.n ?? 0;
  const stuck = await db
    .select({ id: p.id, agency: a.name, agencyId: a.id, amount: p.amount, at: p.createdAt, ref: p.kpayReference })
    .from(p)
    .innerJoin(a, eq(a.id, p.agencyId))
    .where(and(inArray(p.status, ['initiated', 'pending']), lt(p.createdAt, new Date(Date.now() - DAY))))
    .limit(5);
  const errors = await db.select({ code: schema.errorGroups.code, message: schema.errorGroups.message, count: schema.errorGroups.count, lastAt: schema.errorGroups.lastAt }).from(schema.errorGroups).where(eq(schema.errorGroups.status, 'new')).orderBy(desc(schema.errorGroups.lastAt)).limit(5);
  const payments = await db
    .select({ agency: a.name, agencyId: a.id, plan: p.plan, months: p.months, amount: p.amount, status: p.status, at: p.createdAt })
    .from(p)
    .innerJoin(a, eq(a.id, p.agencyId))
    .orderBy(desc(p.createdAt))
    .limit(8);
  const recent = [
    ...all.slice(0, 8).map((x) => ({ kind: 'signup' as const, at: x.createdAt, agency: x.name, agencyId: x.id, text: `${x.city} · ${x.country}` })),
    ...payments.map((x) => ({ kind: x.status === 'succeeded' ? ('paid' as const) : x.status === 'failed' ? ('failed' as const) : ('payment' as const), at: x.at.toISOString(), agency: x.agency, agencyId: x.agencyId, text: `${x.plan} · ${x.months} mois · ${x.amount}` })),
  ]
    .sort((x, y) => y.at.localeCompare(x.at))
    .slice(0, 8);
  return {
    kpis: {
      signups: [signups(from, now), signups(prev, from)],
      active: all.filter((x) => x.orders7 > 0).length,
      trials: all.filter((x) => x.status === 'trial').length,
      paying: all.filter((x) => x.status === 'active').length,
      revenue: [await revenue(from, now), await revenue(prev, from)],
      delivered: [await delivered(from, now), await delivered(prev, from)],
    },
    stuck: stuck.map((x) => ({ ...x, at: x.at.toISOString() })),
    errors: errors.map((x) => ({ ...x, lastAt: x.lastAt.toISOString() })),
    recent,
  };
}

/** Fiche agence (C-06 à C-10). */
export async function loadAgency(id: string) {
  const { db } = getDb();
  const row = (await listAgencies()).find((x) => x.id === id);
  if (!row) return null;
  const [agency] = await db.select({ timezone: a.timezone, currency: a.currencyCode }).from(a).where(eq(a.id, id));
  const [owner] = await db
    .select({ whatsapp: u.whatsapp, locale: u.locale, marketing: u.marketingOptIn })
    .from(m)
    .innerJoin(u, eq(u.id, m.userId))
    .where(and(eq(m.agencyId, id), eq(m.isOwner, true)));
  const lastLogin = await db.select({ at: sql<Date>`max(${schema.session.updatedAt})` }).from(schema.session).innerJoin(m, eq(m.userId, schema.session.userId)).where(and(eq(m.agencyId, id), eq(m.isOwner, true)));
  const answers = await db
    .select({ label: schema.onboardingQuestions.label, options: schema.onboardingQuestions.options, key: schema.onboardingAnswers.optionKey })
    .from(schema.onboardingAnswers)
    .innerJoin(schema.onboardingQuestions, eq(schema.onboardingQuestions.id, schema.onboardingAnswers.questionId))
    .where(eq(schema.onboardingAnswers.agencyId, id))
    .orderBy(schema.onboardingQuestions.position);
  const notes = await db.select().from(schema.agencyNotes).where(eq(schema.agencyNotes.agencyId, id)).orderBy(desc(schema.agencyNotes.createdAt));
  const [suspension] = await db.select().from(schema.suspensions).where(eq(schema.suspensions.agencyId, id));
  const counts = async (t: typeof m | typeof schema.drivers | typeof schema.partners | typeof schema.partnerLinks, extra?: ReturnType<typeof eq>) =>
    (await db.select({ n: count() }).from(t).where(and(eq(t.agencyId, id), extra)))[0]?.n ?? 0;
  const day = (d: number) => new Date(Date.now() - d * DAY);
  const launched = async (f: Date, t: Date) => (await db.select({ n: count() }).from(o).where(and(eq(o.agencyId, id), gte(o.launchedAt, f), lt(o.launchedAt, t))))[0]?.n ?? 0;
  const [deliv7] = await db.select({ n: count() }).from(o).where(and(eq(o.agencyId, id), eq(o.status, 'delivered'), gte(o.closedAt, day(7))));
  const perDay = await db
    .select({ d: sql<string>`to_char(${o.launchedAt} at time zone ${agency!.timezone}, 'YYYY-MM-DD')`, n: count() })
    .from(o)
    .where(and(eq(o.agencyId, id), gte(o.launchedAt, day(30))))
    .groupBy(sql`1`);
  const payments = await db
    .select({ id: p.id, at: p.createdAt, plan: p.plan, months: p.months, amount: p.amount, currency: p.currencyCode, method: p.method, ref: p.kpayReference, status: p.status, invoice: schema.invoices.number })
    .from(p)
    .leftJoin(schema.invoices, eq(schema.invoices.paymentId, p.id))
    .where(eq(p.agencyId, id))
    .orderBy(desc(p.createdAt))
    .limit(50);
  const events = await db.select().from(schema.subscriptionEvents).where(eq(schema.subscriptionEvents.agencyId, id)).orderBy(desc(schema.subscriptionEvents.createdAt)).limit(20);
  const history = await db.select().from(schema.adminAudit).where(eq(schema.adminAudit.agencyId, id)).orderBy(desc(schema.adminAudit.createdAt)).limit(50);
  const r = schema.referrals;
  const [ref] = await db.select({ signed: count(), paid: sql<number>`count(${r.rewardedAt})::int`, days: sql<number>`coalesce(sum(${r.daysEarned}), 0)::int` }).from(r).where(eq(r.referrerAgencyId, id));
  const [code] = await db.select({ code: schema.referralCodes.code }).from(schema.referralCodes).where(eq(schema.referralCodes.agencyId, id));
  const [source] = await db.select({ name: a.name }).from(r).innerJoin(a, eq(a.id, r.referrerAgencyId)).where(eq(r.referredAgencyId, id));
  return {
    ...row,
    timezone: agency!.timezone,
    currency: agency!.currency,
    owner: { name: row.owner, email: row.email, phone: row.phone, whatsapp: owner?.whatsapp ?? null, locale: owner?.locale ?? 'fr', marketing: owner?.marketing ?? false, lastLogin: lastLogin[0]?.at ? new Date(lastLogin[0].at).toISOString() : null },
    source: source?.name ?? null,
    answers: answers.map((x) => ({ question: (x.label as { fr: string }).fr, answer: ((x.options as { key: string; label: { fr: string } }[]).find((o2) => o2.key === x.key)?.label.fr ?? x.key) })),
    notes: notes.map((n) => ({ ...n, createdAt: n.createdAt.toISOString() })),
    suspension: suspension ? { reason: suspension.reason, at: suspension.createdAt.toISOString() } : null,
    activity: {
      launched7: await launched(day(7), new Date()),
      launchedPrev7: await launched(day(14), day(7)),
      delivered7: deliv7?.n ?? 0,
      launched30: await launched(day(30), new Date()),
      perDay: perDay.sort((x, y) => x.d.localeCompare(y.d)),
      drivers: await counts(schema.drivers, inArray(schema.drivers.status, ['pending', 'active']) as ReturnType<typeof eq>),
      users: await counts(m),
      partners: await counts(schema.partners),
      connectedPartners: await counts(schema.partnerLinks),
    },
    referral: { code: code?.code ?? null, ...ref! },
    payments: payments.map((x) => ({ ...x, at: x.at.toISOString() })),
    events: events.map((x) => ({ ...x, createdAt: x.createdAt.toISOString() })),
    history: history.map((x) => ({ ...x, createdAt: x.createdAt.toISOString() })),
  };
}
export type AgencyDetail = NonNullable<Awaited<ReturnType<typeof loadAgency>>>;

/** Recherche globale (C-04) : agences, comptes (téléphones masqués), paiements, codes d'erreur. */
export async function search(q: string) {
  const { db } = getDb();
  const like = `%${q.replace(/[%_\\]/g, '')}%`;
  if (/^KOE-/i.test(q)) {
    const errors = await db.select({ code: schema.errorGroups.code, message: schema.errorGroups.message }).from(schema.errorGroups).where(ilike(schema.errorGroups.code, like)).limit(5);
    return { agencies: [], accounts: [], payments: [], errors };
  }
  const agencies = await db.select({ id: a.id, name: a.name, city: a.city }).from(a).where(or(ilike(a.name, like), ilike(a.city, like))).limit(6);
  const accounts = await db
    .select({ name: u.name, email: u.email, phone: u.phone, agencyId: m.agencyId })
    .from(u)
    .leftJoin(m, eq(m.userId, u.id))
    .where(or(ilike(u.name, like), ilike(u.email, like), ilike(u.phone, like)))
    .limit(6);
  const payments = await db
    .select({ ref: p.kpayReference, agencyId: p.agencyId, amount: p.amount, invoice: schema.invoices.number })
    .from(p)
    .leftJoin(schema.invoices, eq(schema.invoices.paymentId, p.id))
    .where(or(ilike(p.kpayReference, like), ilike(schema.invoices.number, like)))
    .limit(5);
  return { agencies, accounts: accounts.map((x) => ({ ...x, phone: x.phone ? `${x.phone.slice(0, 6)} •• •• ${x.phone.slice(-2)}` : null })), payments, errors: [] };
}

export const openPayments = () =>
  getDb()
    .db.select({ id: p.id, agency: a.name, agencyId: a.id, plan: p.plan, months: p.months, amount: p.amount, currency: p.currencyCode, method: p.method, ref: p.kpayReference, status: p.status, at: p.createdAt, confirmedAt: p.confirmedAt })
    .from(p)
    .innerJoin(a, eq(a.id, p.agencyId))
    .orderBy(desc(p.createdAt))
    .limit(200);

export const activeMaintenance = () => getDb().db.select().from(schema.maintenance).where(isNull(schema.maintenance.endedAt)).orderBy(desc(schema.maintenance.startsAt));

/** Temps de réponse de la base (monitoring). */
export async function dbPing() {
  const t = Date.now();
  await getDb().db.execute(sql`select 1`);
  return Date.now() - t;
}

/** Indicateurs de l'écran Abonnements et paiements (C-12, C-13). */
export function billingSummary(payments: Awaited<ReturnType<typeof openPayments>>, agencies: AgencyRow[]) {
  const now = Date.now();
  const waiting = payments.filter((x) => x.status === 'initiated' || x.status === 'pending');
  return {
    fcfa30: payments.filter((x) => x.status === 'succeeded' && x.confirmedAt && +x.confirmedAt > now - 30 * DAY && (x.currency === 'XAF' || x.currency === 'XOF')).reduce((acc, x) => acc + x.amount, 0),
    waiting,
    stuck: waiting.filter((x) => +x.at < now - DAY),
    failed: payments.filter((x) => x.status === 'failed' && +x.at > now - 30 * DAY),
    soon: agencies.filter((x) => x.endsAt && +new Date(x.endsAt) > now && +new Date(x.endsAt) < now + 7 * DAY).length,
  };
}
