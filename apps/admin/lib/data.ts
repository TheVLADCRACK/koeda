import { subscriptionState, type Subscription } from '@koeda/core';
import { schema } from '@koeda/db';
import { and, count, desc, eq, gte, ilike, inArray, isNull, like, lt, lte, or, sql, sum } from 'drizzle-orm';
import { getDb } from './db';
import { maskParams } from './format';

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
  const before = await db.select({ agencyId: o.agencyId, n: count() }).from(o).where(and(gte(o.launchedAt, new Date(+week - 7 * DAY)), lt(o.launchedAt, week))).groupBy(o.agencyId);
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
      ordersPrev7: before.find((x) => x.agencyId === r.id)?.n ?? 0,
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
  const payments = await db
    .select({ agency: a.name, agencyId: a.id, plan: p.plan, months: p.months, amount: p.amount, currency: p.currencyCode, status: p.status, ref: p.kpayReference, at: p.createdAt, confirmedAt: p.confirmedAt })
    .from(p)
    .innerJoin(a, eq(a.id, p.agencyId))
    .orderBy(desc(p.createdAt))
    .limit(200);
  const support = await db.select({ agency: a.name, agencyId: a.id, subject: schema.supportConversations.subject, status: schema.supportConversations.status, at: schema.supportConversations.lastMessageAt }).from(schema.supportConversations).innerJoin(a, eq(a.id, schema.supportConversations.agencyId)).orderBy(desc(schema.supportConversations.lastMessageAt)).limit(5);
  const recent = [
    ...all.slice(0, 8).map((x) => ({ kind: 'signup' as const, at: x.createdAt, agency: x.name, agencyId: x.id, title: x.country, sub: x.status === 'trial' ? 'Essai de 14 jours' : '' })),
    ...payments.slice(0, 8).filter((x) => x.status === 'succeeded' || x.status === 'failed').map((x) => ({ kind: x.status === 'succeeded' ? ('paid' as const) : ('failed' as const), at: x.at.toISOString(), agency: x.agency, agencyId: x.agencyId, title: `${x.plan} ${x.months} mois`, sub: [`${new Intl.NumberFormat('fr').format(x.amount)} ${x.currency === 'XAF' || x.currency === 'XOF' ? 'F' : x.currency}`, x.ref].filter(Boolean).join(' · ') })),
    ...support.map((x) => ({ kind: 'support' as const, at: x.at.toISOString(), agency: x.agency, agencyId: x.agencyId, title: `« ${x.subject} »`, sub: x.status === 'open' ? 'En attente de réponse' : x.status === 'waiting' ? 'Réponse envoyée' : 'Résolue' })),
  ]
    .sort((x, y) => y.at.localeCompare(x.at))
    .slice(0, 6);
  // Courbe de croissance : agences inscrites (cumul) et abonnées payantes (période payée en cours) à 11 dates.
  const start = period === 'all' ? Math.min(...all.map((x) => +new Date(x.createdAt)), Date.now() - DAY) : +from;
  const paid = payments.filter((x) => x.status === 'succeeded' && x.confirmedAt);
  const growth = Array.from({ length: 11 }, (_, i) => {
    const t = start + ((Date.now() - start) * i) / 10;
    return {
      at: new Date(t).toISOString(),
      signed: all.filter((x) => +new Date(x.createdAt) <= t).length,
      paying: new Set(paid.filter((x) => +x.confirmedAt! <= t && t < +x.confirmedAt! + x.months * 30 * DAY).map((x) => x.agencyId)).size,
    };
  });
  const countries = Object.entries(all.reduce<Record<string, number>>((acc, x) => ((acc[x.country] = (acc[x.country] ?? 0) + 1), acc), {})).sort((x, y) => y[1] - x[1]).slice(0, 5);
  return {
    kpis: {
      signups: [signups(from, now), signups(prev, from)],
      // « Agence active » : au moins 5 commandes lancées en 7 jours (CDC 8.17.3, à vérifier au pilote).
      active: all.filter((x) => x.orders7 >= 5).length,
      trials: all.filter((x) => x.status === 'trial').length,
      paying: all.filter((x) => x.status === 'active').length,
      revenue: [await revenue(from, now), await revenue(prev, from)],
      delivered: [await delivered(from, now), await delivered(prev, from)],
    },
    recent,
    growth,
    countries,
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
    .select({ id: p.id, at: p.createdAt, plan: p.plan, months: p.months, amount: p.amount, currency: p.currencyCode, method: p.method, provider: p.provider, ref: p.kpayReference, status: p.status, invoice: schema.invoices.number, snapshot: schema.invoices.snapshot })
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
  const sc = schema.supportConversations;
  const support = await db.select({ id: sc.id, subject: sc.subject, status: sc.status, at: sc.lastMessageAt, partner: schema.partners.displayName, driver: schema.drivers.name }).from(sc).leftJoin(schema.partners, eq(schema.partners.id, sc.partnerId)).leftJoin(schema.drivers, eq(schema.drivers.id, sc.driverId)).where(eq(sc.agencyId, id)).orderBy(desc(sc.lastMessageAt)).limit(10);
  const [firstStatement] = await db.select({ at: sql<Date | null>`min(${schema.statements.createdAt})` }).from(schema.statements).where(eq(schema.statements.agencyId, id));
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
    support: support.map((x) => ({ ...x, at: x.at.toISOString() })),
    firstStatement: firstStatement?.at ? new Date(firstStatement.at).toISOString() : null,
  };
}
export type AgencyDetail = NonNullable<Awaited<ReturnType<typeof loadAgency>>>;

export type AccountRow = { key: string; kind: 'owner' | 'member' | 'partner' | 'driver'; id: string; name: string; contact: string; role: string; agencies: { id: string; name: string }[]; lastAt: string | null; sessions: number };
const ROLE: Record<string, string> = { dispatcher: 'Dispatcher', closer: 'Closeur', cashier: 'Caissier', accountant: 'Comptable', stock: 'Gestionnaire de stock', custom: 'Rôle personnalisé' };
const maskPhone = (x: string | null) => (x ? `${x.slice(0, 4)} ${x.slice(4, 5)} ${x.slice(5, 7)} •• •• ${x.slice(-2)}` : '');

/** Comptes (C-11) : propriétaires, employés, partenaires (comptes globaux) et livreurs, avec leurs sessions actives. */
export async function listAccounts(): Promise<AccountRow[]> {
  const { db } = getDb();
  const ss = schema.session;
  const sess = await db.select({ userId: ss.userId, n: sql<number>`count(*) filter (where ${ss.expiresAt} > now())::int`, last: sql<Date>`max(${ss.updatedAt})` }).from(ss).groupBy(ss.userId);
  const S = new Map(sess.map((x) => [x.userId, x]));
  const members = await db.select({ id: u.id, name: u.name, email: u.email, owner: m.isOwner, role: m.roleLabel, agencyId: a.id, agency: a.name }).from(m).innerJoin(u, eq(u.id, m.userId)).innerJoin(a, eq(a.id, m.agencyId));
  const pl = schema.partnerLinks;
  const partners = await db.select({ id: u.id, name: u.name, email: u.email, agencyId: a.id, agency: a.name }).from(pl).innerJoin(u, eq(u.id, pl.userId)).innerJoin(a, eq(a.id, pl.agencyId));
  const dr = schema.drivers;
  const ds = schema.driverSessions;
  const drivers = await db
    .select({ id: dr.id, name: dr.name, phone: dr.phone, agencyId: a.id, agency: a.name, n: sql<number>`count(${ds.id}) filter (where ${ds.revokedAt} is null)::int`, last: sql<Date | null>`max(${ds.lastSeenAt})` })
    .from(dr)
    .innerJoin(a, eq(a.id, dr.agencyId))
    .leftJoin(ds, eq(ds.driverId, dr.id))
    .where(inArray(dr.status, ['pending', 'active', 'suspended']))
    .groupBy(dr.id, a.id);
  const iso = (d: Date | null | undefined) => (d ? new Date(d).toISOString() : null);
  const partnerRows = new Map<string, AccountRow>();
  for (const x of partners) {
    const row = partnerRows.get(x.id) ?? { key: `p-${x.id}`, kind: 'partner' as const, id: x.id, name: x.name, contact: x.email, role: 'Partenaire', agencies: [], lastAt: iso(S.get(x.id)?.last), sessions: S.get(x.id)?.n ?? 0 };
    row.agencies.push({ id: x.agencyId, name: x.agency });
    partnerRows.set(x.id, row);
  }
  return [
    ...members.map((x) => ({ key: `m-${x.id}`, kind: x.owner ? ('owner' as const) : ('member' as const), id: x.id, name: x.name, contact: x.email, role: x.owner ? 'Propriétaire' : x.role ? (ROLE[x.role] ?? x.role) : 'Employé', agencies: [{ id: x.agencyId, name: x.agency }], lastAt: iso(S.get(x.id)?.last), sessions: S.get(x.id)?.n ?? 0 })),
    ...partnerRows.values(),
    ...drivers.map((x) => ({ key: `d-${x.id}`, kind: 'driver' as const, id: x.id, name: x.name, contact: maskPhone(x.phone), role: 'Livreur', agencies: [{ id: x.agencyId, name: x.agency }], lastAt: iso(x.last), sessions: x.n })),
  ].sort((x, y) => (y.lastAt ?? '').localeCompare(x.lastAt ?? ''));
}

/** Recherche globale (C-04) : agences, comptes (téléphones masqués), paiements, codes d'erreur. */
export async function search(q: string) {
  const { db } = getDb();
  const like = `%${q.replace(/[%_\\]/g, '')}%`;
  if (/^KOE-/i.test(q)) {
    const errors = await db.select({ code: schema.errorGroups.code, message: schema.errorGroups.message, count: schema.errorGroups.count }).from(schema.errorGroups).where(ilike(schema.errorGroups.code, like)).limit(5);
    return { agencies: [] as { id: string; name: string; logo: string; sub: string }[], accounts: [] as { name: string; agencyId: string | null; sub: string }[], payments: [] as { agencyId: string | null; title: string; sub: string }[], errors };
  }
  const t = q.toLowerCase();
  const STATUS = { trial: 'essai', active: 'actif', grace: 'grâce', blocked: 'bloqué', suspended: 'suspendu' } as const;
  const PLANS = { essentiel: 'Essentiel', pro: 'Pro', business: 'Business' } as const;
  const agencies = (await listAgencies())
    .filter((x) => [x.name, x.city, x.owner ?? ''].some((v) => v.toLowerCase().includes(t)))
    .slice(0, 6)
    .map((x) => ({ id: x.id, name: x.name, logo: x.prefix, sub: [x.owner, x.city, PLANS[x.plan], STATUS[x.status]].filter(Boolean).join(' · ') }));
  const accounts = await db
    .select({ name: u.name, email: u.email, phone: u.phone, agencyId: m.agencyId, owner: m.isOwner, role: m.roleLabel, agency: a.name })
    .from(u)
    .leftJoin(m, eq(m.userId, u.id))
    .leftJoin(a, eq(a.id, m.agencyId))
    .where(or(ilike(u.name, like), ilike(u.email, like), ilike(u.phone, like)))
    .limit(6);
  const payments = await db
    .select({ ref: p.kpayReference, agencyId: p.agencyId, amount: p.amount, currency: p.currencyCode, plan: p.plan, months: p.months, at: p.createdAt, agency: a.name, invoice: schema.invoices.number })
    .from(p)
    .leftJoin(schema.invoices, eq(schema.invoices.paymentId, p.id))
    .leftJoin(a, eq(a.id, p.agencyId))
    .where(or(ilike(p.kpayReference, like), ilike(schema.invoices.number, like)))
    .limit(5);
  const money = (n: number, c: string) => `${new Intl.NumberFormat('fr').format(n)} ${c === 'XAF' || c === 'XOF' ? 'F' : c}`;
  return {
    agencies,
    accounts: accounts.map((x) => ({ name: x.name, agencyId: x.agencyId, sub: [x.email, x.owner ? 'propriétaire' : x.role, x.agency].filter(Boolean).join(' · ') })),
    payments: payments.map((x) => ({ agencyId: x.agencyId, title: x.invoice ?? x.ref ?? '—', sub: [x.agency, `${PLANS[x.plan]} ${x.months} mois`, money(x.amount, x.currency), new Intl.DateTimeFormat('fr', { day: 'numeric', month: 'short' }).format(x.at)].filter(Boolean).join(' · ') })),
    errors: [] as { code: string; message: string; count: number }[],
  };
}

export const openPayments = () =>
  getDb()
    .db.select({ id: p.id, agency: a.name, agencyId: a.id, plan: p.plan, months: p.months, amount: p.amount, currency: p.currencyCode, method: p.method, provider: p.provider, ref: p.kpayReference, status: p.status, failure: p.failure, at: p.createdAt, checkedAt: p.checkedAt, confirmedAt: p.confirmedAt })
    .from(p)
    .innerJoin(a, eq(a.id, p.agencyId))
    .orderBy(desc(p.createdAt))
    .limit(200);

/** Contrôle des paiements (C-14) : aiguillage KPay / SasPay, répartition, écarts et webhooks refusés (30 jours). */
export async function paymentControl() {
  const { db } = getDb();
  const since = new Date(Date.now() - 30 * DAY);
  const [routing] = await db.select().from(schema.paymentRouting).where(eq(schema.paymentRouting.id, 1));
  const split = await db.select({ provider: p.provider, n: count() }).from(p).where(and(eq(p.status, 'succeeded'), gte(p.confirmedAt, since))).groupBy(p.provider);
  const [mismatch] = await db.select({ n: count() }).from(p).where(and(eq(p.failure, 'mismatch'), gte(p.createdAt, since)));
  const g = schema.errorGroups;
  const [refused] = await db.select({ n: sql<number>`coalesce(sum(${g.count}), 0)::int` }).from(g).where(and(like(g.message, 'Webhook refusé%'), gte(g.lastAt, since)));
  return {
    routing: routing ?? { mode: 'auto' as const, kpayDownUntil: null, kpayDownReason: null, updatedBy: null, updatedAt: new Date() },
    split: { kpay: split.find((x) => x.provider === 'kpay')?.n ?? 0, saspay: split.find((x) => x.provider === 'saspay')?.n ?? 0 },
    mismatch: mismatch?.n ?? 0,
    refused: refused?.n ?? 0,
  };
}

/**
 * Tâches du worker (C-34) lues dans le schéma pgboss (créé par le worker à son premier démarrage) ;
 * null si le worker n'a jamais tourné.
 */
export async function workerJobs() {
  const { db } = getDb();
  try {
    const schedules = await db.execute<{ name: string; cron: string }>(sql`select name, cron from pgboss.schedule order by name`);
    const last = await db.execute<{ name: string; state: string; at: Date; ms: number | null }>(
      sql`select distinct on (name) name, state, coalesce(completed_on, started_on, created_on) as at, (extract(epoch from completed_on - started_on) * 1000)::int as ms from pgboss.job where left(name, 2) <> '__' and state in ('completed', 'failed', 'active', 'retry') order by name, created_on desc`,
    );
    const failed = await db.execute<{ id: string; name: string; at: Date; output: unknown }>(sql`select id, name, coalesce(completed_on, created_on) as at, output from pgboss.job where state = 'failed' order by created_on desc limit 20`);
    return { schedules: schedules.rows, last: new Map(last.rows.map((x) => [x.name, x])), failed: failed.rows };
  } catch (e) {
    console.warn(JSON.stringify({ level: 'warn', message: 'état du worker illisible', error: (e as Error).message.slice(0, 200) }));
    return null;
  }
}

/** Bornes des cases de l'histogramme des durées (identiques à apps/app/lib/route-stats.ts). */
const BUCKETS = [25, 50, 100, 200, 300, 500, 750, 1000, 2000, 5000];
/** Centile d'un histogramme : borne haute de la case qui le contient (null sans requête). */
export function percentile(buckets: number[], p: number) {
  const total = buckets.reduce((a, b) => a + b, 0);
  if (!total) return null;
  let seen = 0;
  for (const [i, n] of buckets.entries()) {
    seen += n;
    if (seen >= total * p) return BUCKETS[i] ?? 5000;
  }
  return 5000;
}

export const SERVICES = { database: 'Base de données', auth: 'Authentification', payments: 'Paiements (KPay, SasPay)', realtime: 'Temps réel', worker: 'Worker (files)', push: 'Notifications push (FCM)', storage: 'Stockage des fichiers', email: 'Envoi des e-mails' } as const;

/** Monitoring (C-18) : mesures réelles du worker (services, charge) et de l'API (durées), 30 jours. */
export async function monitoring() {
  const { db } = getDb();
  const h = schema.healthChecks;
  const checks = await db.select().from(h).where(gte(h.day, sql`current_date - 29`)).orderBy(h.day);
  const r = schema.routeStats;
  const routes = await db.select().from(r).where(gte(r.hour, new Date(Date.now() - DAY)));
  const add = (a: number[], b: number[]) => b.map((x, i) => x + (a[i] ?? 0));
  const byRoute = new Map<string, { count: number; errors: number; buckets: number[] }>();
  let all: number[] = [];
  let count = 0;
  let errors = 0;
  for (const x of routes) {
    const cur = byRoute.get(x.route) ?? { count: 0, errors: 0, buckets: [] };
    byRoute.set(x.route, { count: cur.count + x.count, errors: cur.errors + x.errors, buckets: add(cur.buckets, x.buckets) });
    all = add(all, x.buckets);
    count += x.count;
    errors += x.errors;
  }
  const [host] = await db.select().from(schema.hostMetrics).orderBy(desc(schema.hostMetrics.at)).limit(1);
  const days = Array.from({ length: 30 }, (_, i) => new Date(Date.now() - (29 - i) * DAY).toISOString().slice(0, 10));
  const services = (Object.keys(SERVICES) as (keyof typeof SERVICES)[]).map((key) => {
    const rows = checks.filter((c) => c.service === key);
    const last = rows.at(-1);
    const ok = rows.reduce((a, c) => a + c.ok, 0);
    const total = rows.reduce((a, c) => a + c.total, 0);
    return { key, label: SERVICES[key], measured: total > 0, uptime: total ? (ok / total) * 100 : null, lastOk: last?.lastOk ?? null, note: last?.lastNote ?? null, bars: days.map((d) => { const c = rows.find((x) => String(x.day) === d); return c ? c.ok / c.total : null; }) };
  });
  return {
    median: percentile(all, 0.5),
    p95: percentile(all, 0.95),
    errorRate: count ? (errors / count) * 100 : null,
    host: host ?? null,
    services,
    slow: [...byRoute].map(([route, v]) => ({ route, median: percentile(v.buckets, 0.5), p95: percentile(v.buckets, 0.95), errors: v.count ? (v.errors / v.count) * 100 : 0 })).sort((a, b) => (b.p95 ?? 0) - (a.p95 ?? 0)).slice(0, 3),
  };
}

export const activeMaintenance = () => getDb().db.select().from(schema.maintenance).where(and(isNull(schema.maintenance.endedAt), lte(schema.maintenance.startsAt, new Date()))).orderBy(desc(schema.maintenance.startsAt));

/** Temps de réponse de la base (monitoring). */
export async function dbPing() {
  const t = Date.now();
  await getDb().db.execute(sql`select 1`);
  return Date.now() - t;
}

/** Origine de l'échéance actuelle (C-12) : dernier événement d'abonnement de chaque agence. */
export async function subscriptionOrigins() {
  const e = schema.subscriptionEvents;
  const rows = await getDb().db.selectDistinctOn([e.agencyId], { agencyId: e.agencyId, kind: e.kind, days: e.days, reason: e.reason }).from(e).orderBy(e.agencyId, desc(e.createdAt));
  return new Map(rows.map((x) => [x.agencyId, x.kind === 'paid' ? 'renouvellement' : x.kind === 'days_offered' ? `${x.reason === 'referral' ? 'parrainage' : (x.reason ?? 'geste')} (+${x.days ?? 0} j)` : 'essai']));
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

export type ConsoleAlert = { tone: 'err' | 'warn' | 'ok'; icon: 'alert' | 'hourglass' | 'chat' | 'wrench'; title: string; sub: string; href: string; cta: string };

/** Alertes à traiter (C-03, cloche du haut) : seulement des faits lus en base, jamais inventés. */
export async function loadAlerts(): Promise<ConsoleAlert[]> {
  const { db } = getDb();
  const stuck = await db
    .select({ agency: a.name, agencyId: a.id, amount: p.amount, currency: p.currencyCode, at: p.createdAt, ref: p.kpayReference })
    .from(p)
    .innerJoin(a, eq(a.id, p.agencyId))
    .where(and(inArray(p.status, ['initiated', 'pending']), lt(p.createdAt, new Date(Date.now() - DAY))))
    .orderBy(p.createdAt)
    .limit(5);
  const errors = await db.select({ code: schema.errorGroups.code, message: schema.errorGroups.message, count: schema.errorGroups.count }).from(schema.errorGroups).where(eq(schema.errorGroups.status, 'new')).orderBy(desc(schema.errorGroups.lastAt)).limit(5);
  const waiting = await db.select({ agency: a.name, subject: schema.supportConversations.subject, id: schema.supportConversations.id }).from(schema.supportConversations).innerJoin(a, eq(a.id, schema.supportConversations.agencyId)).where(eq(schema.supportConversations.status, 'open')).orderBy(schema.supportConversations.lastMessageAt).limit(3);
  const [m] = await activeMaintenance();
  const hours = (d: Date) => Math.round((Date.now() - +d) / 3_600_000);
  const g = schema.errorGroups;
  const [refused] = await db.select({ n: sql<number>`coalesce(sum(${g.count}), 0)::int`, since: sql<Date | null>`min(${g.firstAt})` }).from(g).where(and(like(g.message, 'Webhook refusé%'), gte(g.lastAt, new Date(Date.now() - DAY))));
  const jobs = await workerJobs();
  const failedJob = jobs?.failed[0];
  const hm = (d: Date) => new Intl.DateTimeFormat('fr', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Douala' }).format(new Date(d)).replace(':', ' h ');
  return [
    ...(m ? [{ tone: 'warn' as const, icon: 'wrench' as const, title: 'Maintenance en cours', sub: m.message.fr, href: '/maintenance', cta: 'Voir' }] : []),
    ...(refused?.n ? [{ tone: 'err' as const, icon: 'alert' as const, title: `${refused.n} webhook${refused.n > 1 ? 's' : ''} refusé${refused.n > 1 ? 's' : ''}`, sub: `Signature invalide${refused.since ? ` · depuis ${hm(refused.since)}` : ''}`, href: '/billing/control', cta: 'Voir' }] : []),
    ...(failedJob ? [{ tone: 'warn' as const, icon: 'hourglass' as const, title: `Tâche « ${failedJob.name} » en échec`, sub: hm(failedJob.at), href: '/monitoring/tech', cta: 'Détail' }] : []),
    ...errors.map((x) => ({ tone: 'err' as const, icon: 'alert' as const, title: `Erreur ${x.code} · ${x.count} fois`, sub: maskParams(x.message).split(/\s+params: /)[0]!, href: `/monitoring?code=${x.code}`, cta: 'Voir' })),
    ...stuck.map((x) => ({ tone: 'warn' as const, icon: 'hourglass' as const, title: `Paiement en attente depuis ${hours(x.at)} h`, sub: [x.agency, `${new Intl.NumberFormat('fr').format(x.amount)} ${x.currency === 'XAF' || x.currency === 'XOF' ? 'F' : x.currency}`, x.ref].filter(Boolean).join(' · '), href: '/billing/control', cta: 'Vérifier' })),
    ...waiting.map((x) => ({ tone: 'warn' as const, icon: 'chat' as const, title: `Support en attente · ${x.agency}`, sub: `« ${x.subject} »`, href: `/support?c=${x.id}`, cta: 'Répondre' })),
  ];
}

/** Compteurs du menu (C-03) : conversations de support ouvertes, erreurs nouvelles. */
export async function navCounts() {
  const { db } = getDb();
  const [s] = await db.select({ n: count() }).from(schema.supportConversations).where(eq(schema.supportConversations.status, 'open'));
  const [e] = await db.select({ n: count() }).from(schema.errorGroups).where(eq(schema.errorGroups.status, 'new'));
  return { support: s?.n ?? 0, errors: e?.n ?? 0 };
}
