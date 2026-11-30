import { uuidv7 } from '@koeda/core';
import { schema, type Tx } from '@koeda/db';
import { and, asc, desc, eq, isNull, ne, sql } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import { fail, parseBody, requireMember, sessionOf, type ApiEnv } from '../http';
import { inAgency } from '../membership';
import { getDb } from '../db';

/**
 * Support (CDC § 8.14, A-37) : tout membre de l'agence écrit à l'équipe Koeda ; la FAQ s'affiche pendant la frappe.
 * Partenaires (espace /p) et livreurs (app) ont chacun leur propre conversation, rattachée à l'agence (décision du 29/11).
 */
export const support = new Hono<ApiEnv>();
const c_ = schema.supportConversations;
const m_ = schema.supportMessages;

/** À qui appartient la conversation : équipe de l'agence (les deux vides), un partenaire ou un livreur. */
export type SupportScope = { partnerId: string | null; driverId: string | null };
const MEMBERS: SupportScope = { partnerId: null, driverId: null };
const mine = (s: SupportScope) => and(s.partnerId ? eq(c_.partnerId, s.partnerId) : isNull(c_.partnerId), s.driverId ? eq(c_.driverId, s.driverId) : isNull(c_.driverId));

/** Conversation en cours (ou la dernière) de ce demandeur et ses messages ; marquée lue. */
export async function readSupport(tx: Tx, scope: SupportScope) {
  const [conv] = await tx.select().from(c_).where(mine(scope)).orderBy(sql`${c_.status} = 'resolved'`, desc(c_.lastMessageAt)).limit(1);
  const messages = conv ? await tx.select({ id: m_.id, author: m_.author, name: m_.authorName, body: m_.body, at: m_.createdAt }).from(m_).where(eq(m_.conversationId, conv.id)).orderBy(asc(m_.createdAt)) : [];
  if (conv?.unreadByAgency) await tx.update(c_).set({ unreadByAgency: false }).where(eq(c_.id, conv.id));
  return { conversation: conv ? { id: conv.id, status: conv.status } : null, messages };
}

/** Envoi d'un message : rouvre ou crée la conversation du demandeur ; rejouable (même clientRequestId = un seul message). */
export async function writeSupport(tx: Tx, agencyId: string, scope: SupportScope, m: { body: string; clientRequestId: string; name: string; userId: string | null }) {
  const [dup] = await tx.select({ id: m_.id }).from(m_).where(and(eq(m_.agencyId, agencyId), eq(m_.clientRequestId, m.clientRequestId)));
  if (dup) return;
  let [conv] = await tx.select({ id: c_.id }).from(c_).where(and(ne(c_.status, 'resolved'), mine(scope))).orderBy(desc(c_.lastMessageAt)).limit(1).for('update');
  const now = new Date();
  if (!conv) {
    [conv] = await tx.insert(c_).values({ id: uuidv7(), agencyId, subject: m.body.slice(0, 120), createdBy: m.userId, ...scope }).returning({ id: c_.id });
  } else {
    await tx.update(c_).set({ status: 'open', lastMessageAt: now }).where(eq(c_.id, conv.id));
  }
  await tx.insert(m_).values({ id: uuidv7(), agencyId, conversationId: conv!.id, author: 'agency', authorName: m.name, body: m.body, clientRequestId: m.clientRequestId, createdAt: now });
}

/** FAQ publiée, dans la langue demandée. */
export async function supportFaq(lang: 'fr' | 'en') {
  const f = schema.faqEntries;
  const faq = await getDb().db.select({ id: f.id, category: f.category, question: f.question, answer: f.answer }).from(f).where(eq(f.published, true)).orderBy(asc(f.position));
  return faq.map((x) => ({ id: x.id, category: x.category, question: x.question[lang] || x.question.fr, answer: x.answer[lang] || x.answer.fr }));
}
export const supportBody = z.object({ body: z.string().trim().min(1).max(4000), clientRequestId: z.uuid() });

/** Conversation de l'équipe de l'agence et FAQ dans la langue de l'utilisateur. */
support.get('/', async (c) => {
  const r = await requireMember(c);
  if ('error' in r) return r.error;
  const data = await inAgency(r.m.agency.id, r.session.user.id, (tx) => readSupport(tx, MEMBERS));
  const lang = (r.session.user as { locale?: string }).locale === 'en' ? 'en' : 'fr';
  return c.json({ ...data, faq: await supportFaq(lang) });
});

support.post('/messages', async (c) => {
  const b = await parseBody(c, supportBody);
  if ('error' in b) return b.error;
  const r = await requireMember(c);
  if ('error' in r) return r.error;
  await inAgency(r.m.agency.id, r.session.user.id, (tx) => writeSupport(tx, r.m.agency.id, MEMBERS, { ...b.data, name: r.session.user.name, userId: r.session.user.id }));
  return c.json({ status: 'ok' }, 201);
});

/** Une réponse de la FAQ a été ouverte (repère les questions utiles). */
support.post('/faq/:id/view', async (c) => {
  // Simple compteur : tout compte connecté (membre ou partenaire) peut le faire avancer.
  if (!(await sessionOf(c))) return fail(c, 401, 'unauthenticated', 'Connectez-vous.');
  const id = z.uuid().safeParse(c.req.param('id'));
  if (!id.success) return fail(c, 404, 'not_found', 'Question introuvable.');
  await getDb().db.update(schema.faqEntries).set({ views: sql`${schema.faqEntries.views} + 1` }).where(eq(schema.faqEntries.id, id.data));
  return c.json({ status: 'ok' });
});
