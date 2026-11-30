import { CITY_NAME_MAX, AGENCY_NAME_MAX, orderPrefix, uuidv7 } from '@koeda/core';
import { schema } from '@koeda/db';
import { and, eq, isNull } from 'drizzle-orm';
import { Hono } from 'hono';
import { deleteCookie, getCookie } from 'hono/cookie';
import { startSubscription } from '../billing';
import { confirmSignupToSite } from '../site-conversion';
import { z } from 'zod';
import { getDb } from '../db';
import { fail, sessionOf, type ApiEnv } from '../http';
import { ensureDefaultReasons } from '../reasons';
import { activeQuestions, citiesOf, getMembership, inAgency, onboardingStep, timezonesOf } from '../membership';

const collapse = (s: string) => s.trim().replace(/\s+/g, ' ');
const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

const agencyBody = z.object({
  name: z.string().transform(collapse).pipe(z.string().min(1).max(AGENCY_NAME_MAX)),
  city: z.string().transform(collapse).pipe(z.string().min(1).max(CITY_NAME_MAX)),
  timezone: z.string().max(64).optional(),
});

export const onboarding = new Hono<ApiEnv>();

// A-06 : crée l'agence et son propriétaire. Rejouable sans doublon (une seule agence par utilisateur).
onboarding.post('/agency', async (c) => {
  const session = await sessionOf(c);
  if (!session) return fail(c, 401, 'unauthenticated', 'Connectez-vous.');
  const userId = session.user.id;
  const country = session.user.countryCode;
  if (!country) return fail(c, 409, 'profile_incomplete', 'Complétez votre compte.');
  if (await getMembership(userId)) return c.json({ status: 'ok' });

  const body = agencyBody.safeParse(await c.req.json().catch(() => null));
  if (!body.success) {
    return fail(c, 400, 'invalid_body', 'Champ invalide.', { field: String(body.error.issues[0]?.path[0] ?? 'form') });
  }

  const zones = (await timezonesOf(country)).map((z) => z.id);
  const timezone = zones.length === 1 ? zones[0] : body.data.timezone;
  if (!timezone || !zones.includes(timezone)) return fail(c, 400, 'invalid_body', 'Fuseau invalide.', { field: 'timezone' });

  // Ville de la liste si elle y est (orthographe officielle), sinon telle que saisie.
  const known = (await citiesOf(country)).find((x) => fold(x.name) === fold(body.data.city));
  const [ref] = await getDb()
    .db.select({ currency: schema.countries.currencyCode })
    .from(schema.countries)
    .where(eq(schema.countries.code, country));
  if (!ref) return fail(c, 409, 'profile_incomplete', 'Complétez votre compte.');

  const agencyId = uuidv7();
  try {
    await inAgency(agencyId, userId, async (tx) => {
      await tx.insert(schema.agencies).values({
        id: agencyId,
        name: body.data.name,
        countryCode: country,
        currencyCode: ref.currency,
        timezone,
        city: known?.name ?? body.data.city,
        orderPrefix: orderPrefix(body.data.name),
      });
      await tx.insert(schema.members).values({ id: uuidv7(), agencyId, userId, isOwner: true });
      await ensureDefaultReasons(tx, agencyId);
      await startSubscription(tx, agencyId, userId, getCookie(c, 'koeda_ref'));
    });
    deleteCookie(c, 'koeda_ref', { path: '/' });
    // Attribution au site public (visite d'origine) : envoyée après la création, jamais bloquante.
    await confirmSignupToSite({ agencyId, kv: getCookie(c, 'koeda_kv'), plan: getCookie(c, 'koeda_plan'), country });
    deleteCookie(c, 'koeda_kv', { path: '/' });
    deleteCookie(c, 'koeda_plan', { path: '/' });
  } catch (error) {
    // Double envoi : l'autre requête a déjà créé l'agence (index unique sur members.user_id).
    if ((error as { cause?: { code?: string } }).cause?.code === '23505' && (await getMembership(userId))) {
      return c.json({ status: 'ok' });
    }
    throw error;
  }
  return c.json({ status: 'ok' }, 201);
});

const answersBody = z.object({ answers: z.record(z.string().max(40), z.string().max(40)) });

// A-07 : toutes les questions actives sont obligatoires (pas de « Passer »).
onboarding.post('/answers', async (c) => {
  const session = await sessionOf(c);
  if (!session) return fail(c, 401, 'unauthenticated', 'Connectez-vous.');
  const m = await getMembership(session.user.id);
  if (!m?.member.isOwner) return fail(c, 403, 'forbidden', 'Action réservée au propriétaire.');

  const body = answersBody.safeParse(await c.req.json().catch(() => null));
  if (!body.success) return fail(c, 400, 'invalid_body', 'Réponses invalides.');
  const questions = await activeQuestions();
  const missing = questions.filter((q) => !q.options.some((o) => o.key === body.data.answers[q.key])).map((q) => q.key);
  if (missing.length) return fail(c, 400, 'missing_answers', 'Répondez à toutes les questions.', { missing });

  await inAgency(m.agency.id, session.user.id, (tx) =>
    tx
      .insert(schema.onboardingAnswers)
      .values(questions.map((q) => ({ agencyId: m.agency.id, questionId: q.id, optionKey: body.data.answers[q.key]! })))
      .onConflictDoNothing(),
  );
  return c.json({ status: 'ok' });
});

// A-11 : fin de l'onboarding, que les notifications soient activées ou remises à plus tard.
onboarding.post('/complete', async (c) => {
  const session = await sessionOf(c);
  if (!session) return fail(c, 401, 'unauthenticated', 'Connectez-vous.');
  const m = await getMembership(session.user.id);
  if (!m?.member.isOwner) return fail(c, 403, 'forbidden', 'Action réservée au propriétaire.');
  const step = await onboardingStep(session.user.id, m);
  if (step === 'done') return c.json({ status: 'ok' });
  if (step !== 'notifications') return fail(c, 409, 'onboarding_incomplete', 'Terminez les étapes précédentes.');
  const a = schema.agencies;
  await inAgency(m.agency.id, session.user.id, (tx) =>
    tx
      .update(a)
      .set({ onboardingCompletedAt: new Date(), updatedAt: new Date() })
      .where(and(eq(a.id, m.agency.id), isNull(a.onboardingCompletedAt))),
  );
  return c.json({ status: 'ok' });
});

// A-08 : étape facultative « Vos livreurs », faite ou remise à plus tard.
onboarding.post('/drivers-done', async (c) => {
  const session = await sessionOf(c);
  if (!session) return fail(c, 401, 'unauthenticated', 'Connectez-vous.');
  const m = await getMembership(session.user.id);
  if (!m?.member.isOwner) return fail(c, 403, 'forbidden', 'Action réservée au propriétaire.');
  if ((await onboardingStep(session.user.id, m)) !== 'drivers') return c.json({ status: 'ok' });
  const a = schema.agencies;
  await inAgency(m.agency.id, session.user.id, (tx) =>
    tx.update(a).set({ onboardingDriversAt: new Date(), updatedAt: new Date() }).where(and(eq(a.id, m.agency.id), isNull(a.onboardingDriversAt))),
  );
  return c.json({ status: 'ok' });
});

// A-09 : étape facultative « Vos partenaires », faite ou remise à plus tard.
onboarding.post('/partners-done', async (c) => {
  const session = await sessionOf(c);
  if (!session) return fail(c, 401, 'unauthenticated', 'Connectez-vous.');
  const m = await getMembership(session.user.id);
  if (!m?.member.isOwner) return fail(c, 403, 'forbidden', 'Action réservée au propriétaire.');
  if ((await onboardingStep(session.user.id, m)) !== 'partners') return c.json({ status: 'ok' });
  const a = schema.agencies;
  await inAgency(m.agency.id, session.user.id, (tx) =>
    tx.update(a).set({ onboardingPartnersAt: new Date(), updatedAt: new Date() }).where(and(eq(a.id, m.agency.id), isNull(a.onboardingPartnersAt))),
  );
  return c.json({ status: 'ok' });
});

// A-10 : étape facultative « Première commande », faite ou remise à plus tard.
onboarding.post('/first-order-done', async (c) => {
  const session = await sessionOf(c);
  if (!session) return fail(c, 401, 'unauthenticated', 'Connectez-vous.');
  const m = await getMembership(session.user.id);
  if (!m?.member.isOwner) return fail(c, 403, 'forbidden', 'Action réservée au propriétaire.');
  if ((await onboardingStep(session.user.id, m)) !== 'first-order') return c.json({ status: 'ok' });
  const a = schema.agencies;
  await inAgency(m.agency.id, session.user.id, (tx) =>
    tx.update(a).set({ onboardingFirstOrderAt: new Date(), updatedAt: new Date() }).where(and(eq(a.id, m.agency.id), isNull(a.onboardingFirstOrderAt))),
  );
  return c.json({ status: 'ok' });
});
