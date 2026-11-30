'use server';
import { uuidv7 } from '@koeda/core';
import { schema } from '@koeda/db';
import { eq, sql } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { audit } from './audit';
import { getDb } from './db';
import { requireAdmin } from './guard';

type Result = { ok: true } | { ok: false; error: string };
const c_ = schema.supportConversations;

/** Réponse de l'équipe (C-16) : la conversation passe « en attente » et l'agence est prévenue en direct. */
export async function reply(conversationId: string, body: string, requestId: string): Promise<Result> {
  const admin = await requireAdmin();
  const v = z.object({ id: z.uuid(), body: z.string().trim().min(1).max(4000), rid: z.uuid() }).safeParse({ id: conversationId, body, rid: requestId });
  if (!v.success) return { ok: false, error: 'Message vide ou trop long.' };
  await getDb().db.transaction(async (tx) => {
    const [conv] = await tx.select({ agencyId: c_.agencyId, createdBy: c_.createdBy, partnerId: c_.partnerId }).from(c_).where(eq(c_.id, v.data.id)).for('update');
    if (!conv) return;
    const m = schema.supportMessages;
    const [dup] = await tx.select({ id: m.id }).from(m).where(eq(m.clientRequestId, v.data.rid));
    if (dup) return;
    const now = new Date();
    await tx.insert(m).values({ id: uuidv7(), agencyId: conv.agencyId, conversationId: v.data.id, author: 'koeda', authorName: admin.name.split(' ')[0]!, body: v.data.body, clientRequestId: v.data.rid, createdAt: now });
    await tx.update(c_).set({ status: 'waiting', unreadByAgency: true, lastMessageAt: now }).where(eq(c_.id, v.data.id));
    // Centre de notifications de l'auteur de la conversation (CDC § 8.11 : réponse du support, interne).
    if (conv.createdBy) {
      const excerpt = v.data.body.length > 80 ? `${v.data.body.slice(0, 80)}…` : v.data.body;
      await tx.insert(schema.notifications).values({ id: uuidv7(), agencyId: conv.agencyId, userId: conv.createdBy, kind: 'support_reply', data: { excerpt }, link: conv.partnerId ? '/p?support=1' : '/?support=1' });
    }
    // Même canal que le back-office (apps/app/lib/realtime.ts) : l'écran de l'agence se met à jour seul.
    await tx.execute(sql`select pg_notify('koeda_events', ${JSON.stringify({ agencyId: conv.agencyId, kind: 'support', event: 'reply', actor: null })})`);
  });
  revalidatePath('/support');
  return { ok: true };
}

export async function setConversationStatus(conversationId: string, status: 'resolved' | 'open'): Promise<Result> {
  await requireAdmin();
  if (!z.uuid().safeParse(conversationId).success) return { ok: false, error: 'Conversation introuvable.' };
  await getDb().db.update(c_).set({ status }).where(eq(c_.id, conversationId));
  revalidatePath('/support');
  return { ok: true };
}

const faqSchema = z.object({
  id: z.uuid().nullable(),
  category: z.string().trim().min(2).max(60),
  position: z.number().int().min(0).max(999),
  qfr: z.string().trim().min(3).max(200),
  qen: z.string().trim().max(200),
  afr: z.string().trim().min(3).max(3000),
  aen: z.string().trim().max(3000),
  published: z.boolean(),
});

/** FAQ (C-17) : publiée aussitôt, sans redéploiement ; sans version anglaise, la question s'affiche en français. */
export async function saveFaq(input: z.infer<typeof faqSchema>): Promise<Result> {
  const admin = await requireAdmin();
  const v = faqSchema.safeParse(input);
  if (!v.success) return { ok: false, error: 'Question et réponse en français obligatoires.' };
  const d = v.data;
  const f = schema.faqEntries;
  const values = { category: d.category, position: d.position, question: { fr: d.qfr, en: d.qen }, answer: { fr: d.afr, en: d.aen }, published: d.published, updatedAt: new Date() };
  if (d.id) await getDb().db.update(f).set(values).where(eq(f.id, d.id));
  else await getDb().db.insert(f).values({ id: uuidv7(), ...values });
  await audit(admin, 'faq.saved', null, { question: d.qfr });
  revalidatePath('/support/faq');
  return { ok: true };
}

export async function deleteFaq(id: string): Promise<Result> {
  const admin = await requireAdmin();
  if (!z.uuid().safeParse(id).success) return { ok: false, error: 'Question introuvable.' };
  await getDb().db.delete(schema.faqEntries).where(eq(schema.faqEntries.id, id));
  await audit(admin, 'faq.deleted', null, { id });
  revalidatePath('/support/faq');
  return { ok: true };
}

export async function saveReply(id: string | null, title: string, body: string): Promise<Result> {
  await requireAdmin();
  const v = z.object({ title: z.string().trim().min(2).max(80), body: z.string().trim().min(2).max(4000) }).safeParse({ title, body });
  if (!v.success) return { ok: false, error: 'Titre et texte obligatoires.' };
  const r = schema.savedReplies;
  if (id) await getDb().db.update(r).set(v.data).where(eq(r.id, id));
  else await getDb().db.insert(r).values({ id: uuidv7(), ...v.data });
  revalidatePath('/support/faq');
  return { ok: true };
}

export async function deleteReply(id: string): Promise<Result> {
  await requireAdmin();
  if (!z.uuid().safeParse(id).success) return { ok: false, error: 'Réponse introuvable.' };
  await getDb().db.delete(schema.savedReplies).where(eq(schema.savedReplies.id, id));
  revalidatePath('/support/faq');
  return { ok: true };
}

/** « Écrire à l'agence » (C-09) : nouvelle conversation de l'équipe de l'agence, ouverte par Koeda ; rejouable. */
export async function startConversation(agencyId: string, body: string, requestId: string): Promise<Result> {
  const admin = await requireAdmin();
  const v = z.object({ id: z.uuid(), body: z.string().trim().min(1).max(4000), rid: z.uuid() }).safeParse({ id: agencyId, body, rid: requestId });
  if (!v.success) return { ok: false, error: 'Message vide ou trop long.' };
  await getDb().db.transaction(async (tx) => {
    const m = schema.supportMessages;
    const [dup] = await tx.select({ id: m.id }).from(m).where(eq(m.clientRequestId, v.data.rid));
    if (dup) return;
    const now = new Date();
    const conv = uuidv7();
    await tx.insert(c_).values({ id: conv, agencyId: v.data.id, subject: v.data.body.slice(0, 120), status: 'waiting', unreadByAgency: true, lastMessageAt: now });
    await tx.insert(m).values({ id: uuidv7(), agencyId: v.data.id, conversationId: conv, author: 'koeda', authorName: admin.name.split(' ')[0]!, body: v.data.body, clientRequestId: v.data.rid, createdAt: now });
    await audit(admin, 'support.started', v.data.id, {}, tx);
    await tx.execute(sql`select pg_notify('koeda_events', ${JSON.stringify({ agencyId: v.data.id, kind: 'support', event: 'reply', actor: null })})`);
  });
  revalidatePath(`/agencies/${v.data.id}`);
  return { ok: true };
}
