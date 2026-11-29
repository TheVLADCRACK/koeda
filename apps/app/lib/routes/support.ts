import { uuidv7 } from '@koeda/core';
import { schema } from '@koeda/db';
import { and, asc, desc, eq, ne, sql } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import { fail, parseBody, requireMember, type ApiEnv } from '../http';
import { inAgency } from '../membership';
import { getDb } from '../db';

/** Support (CDC § 8.14, A-37) : tout membre de l'agence écrit à l'équipe Koeda ; la FAQ s'affiche pendant la frappe. */
export const support = new Hono<ApiEnv>();
const c_ = schema.supportConversations;
const m_ = schema.supportMessages;

/** Conversation en cours (ou la dernière), ses messages, et la FAQ publiée dans la langue de l'utilisateur. */
support.get('/', async (c) => {
  const r = await requireMember(c);
  if ('error' in r) return r.error;
  const data = await inAgency(r.m.agency.id, r.session.user.id, async (tx) => {
    const [conv] = await tx.select().from(c_).orderBy(sql`${c_.status} = 'resolved'`, desc(c_.lastMessageAt)).limit(1);
    const messages = conv ? await tx.select({ id: m_.id, author: m_.author, name: m_.authorName, body: m_.body, at: m_.createdAt }).from(m_).where(eq(m_.conversationId, conv.id)).orderBy(asc(m_.createdAt)) : [];
    if (conv?.unreadByAgency) await tx.update(c_).set({ unreadByAgency: false }).where(eq(c_.id, conv.id));
    return { conversation: conv ? { id: conv.id, status: conv.status } : null, messages };
  });
  const f = schema.faqEntries;
  const faq = await getDb().db.select({ id: f.id, category: f.category, question: f.question, answer: f.answer }).from(f).where(eq(f.published, true)).orderBy(asc(f.position));
  const lang = (r.session.user as { locale?: string }).locale === 'en' ? 'en' : 'fr';
  return c.json({
    ...data,
    faq: faq.map((x) => ({ id: x.id, category: x.category, question: x.question[lang] || x.question.fr, answer: x.answer[lang] || x.answer.fr })),
  });
});

/** Envoi d'un message : rouvre ou crée la conversation ; rejouable (même clientRequestId = un seul message). */
support.post('/messages', async (c) => {
  const b = await parseBody(c, z.object({ body: z.string().trim().min(1).max(4000), clientRequestId: z.uuid() }));
  if ('error' in b) return b.error;
  const r = await requireMember(c);
  if ('error' in r) return r.error;
  const agencyId = r.m.agency.id;
  await inAgency(agencyId, r.session.user.id, async (tx) => {
    const [dup] = await tx.select({ id: m_.id }).from(m_).where(and(eq(m_.agencyId, agencyId), eq(m_.clientRequestId, b.data.clientRequestId)));
    if (dup) return;
    let [conv] = await tx.select({ id: c_.id }).from(c_).where(ne(c_.status, 'resolved')).orderBy(desc(c_.lastMessageAt)).limit(1).for('update');
    const now = new Date();
    if (!conv) {
      [conv] = await tx.insert(c_).values({ id: uuidv7(), agencyId, subject: b.data.body.slice(0, 120), createdBy: r.session.user.id }).returning({ id: c_.id });
    } else {
      await tx.update(c_).set({ status: 'open', lastMessageAt: now }).where(eq(c_.id, conv.id));
    }
    await tx.insert(m_).values({ id: uuidv7(), agencyId, conversationId: conv!.id, author: 'agency', authorName: r.session.user.name, body: b.data.body, clientRequestId: b.data.clientRequestId, createdAt: now });
  });
  return c.json({ status: 'ok' }, 201);
});

/** Une réponse de la FAQ a été ouverte (repère les questions utiles). */
support.post('/faq/:id/view', async (c) => {
  const r = await requireMember(c);
  if ('error' in r) return r.error;
  const id = z.uuid().safeParse(c.req.param('id'));
  if (!id.success) return fail(c, 404, 'not_found', 'Question introuvable.');
  await getDb().db.update(schema.faqEntries).set({ views: sql`${schema.faqEntries.views} + 1` }).where(eq(schema.faqEntries.id, id.data));
  return c.json({ status: 'ok' });
});
