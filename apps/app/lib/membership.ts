import { NO_AGENCY, schema, withRls, type Tx } from '@koeda/db';
import { and, asc, desc, eq, sql } from 'drizzle-orm';
import type { Subscription } from '@koeda/core';
import { readSubscription } from './billing';
import { getDb } from './db';
import { suspensionOf } from './ops';

export type Agency = typeof schema.agencies.$inferSelect;
export type Member = typeof schema.members.$inferSelect;
export type Membership = { member: Member; agency: Agency; subscription: Subscription; suspended: { reason: string } | null };

/** Agence de l'utilisateur, lue sous RLS avec son identifiant (jamais une valeur venue du client). */
export async function getMembership(userId: string): Promise<Membership | null> {
  const { db } = getDb();
  const member = await withRls(db, { agencyId: NO_AGENCY, actorId: userId }, async (tx) => {
    const [m] = await tx.select().from(schema.members).where(eq(schema.members.userId, userId));
    return m ?? null;
  });
  if (!member) return null;
  const found = await inAgency(member.agencyId, userId, async (tx) => {
    const [a] = await tx.select().from(schema.agencies).where(eq(schema.agencies.id, member.agencyId));
    return a && { agency: a, subscription: await readSubscription(tx, a.id) };
  });
  if (found) return { member, ...found, suspended: await suspensionOf(found.agency.id) };
  return null;
}

export function inAgency<T>(agencyId: string, userId: string, fn: (tx: Tx) => Promise<T>) {
  return withRls(getDb().db, { agencyId, actorId: userId }, fn);
}

export type Question = typeof schema.onboardingQuestions.$inferSelect;

/** Dernière version active de chaque question, dans l'ordre d'affichage. */
export async function activeQuestions(): Promise<Question[]> {
  const q = schema.onboardingQuestions;
  const rows = await getDb()
    .db.selectDistinctOn([q.key])
    .from(q)
    .where(eq(q.active, true))
    .orderBy(q.key, desc(q.version));
  return rows.sort((a, b) => a.position - b.position);
}

export type OnboardingStep = 'agency' | 'questions' | 'drivers' | 'partners' | 'first-order' | 'notifications' | 'done';

/** Étape où reprendre l'onboarding (CDC § 7.2) : seules l'agence et le questionnaire sont obligatoires. */
export async function onboardingStep(userId: string, m: Membership | null): Promise<OnboardingStep> {
  if (!m) return 'agency';
  if (m.agency.onboardingCompletedAt) return 'done';
  if (!m.member.isOwner) return 'done'; // un employé invité n'a pas d'onboarding
  const questions = await activeQuestions();
  const answered = await inAgency(m.agency.id, userId, async (tx) => {
    const [r] = await tx
      .select({ n: sql<number>`count(*)::int` })
      .from(schema.onboardingAnswers)
      .where(and(eq(schema.onboardingAnswers.agencyId, m.agency.id)));
    return r?.n ?? 0;
  });
  if (answered < questions.length) return 'questions';
  // A-08 : une agence déjà passée aux partenaires (avant l'ajout de cette étape) ne revient pas en arrière.
  if (!m.agency.onboardingDriversAt && !m.agency.onboardingPartnersAt) return 'drivers';
  if (!m.agency.onboardingPartnersAt) return 'partners';
  return m.agency.onboardingFirstOrderAt ? 'notifications' : 'first-order';
}

export async function citiesOf(countryCode: string) {
  const c = schema.cities;
  return getDb().db.select({ name: c.name }).from(c).where(eq(c.countryCode, countryCode)).orderBy(asc(c.name));
}

export async function timezonesOf(countryCode: string) {
  const t = schema.timezones;
  return getDb().db.select({ id: t.id }).from(t).where(eq(t.countryCode, countryCode)).orderBy(asc(t.id));
}
