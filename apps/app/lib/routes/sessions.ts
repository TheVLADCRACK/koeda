import { schema } from '@koeda/db';
import { and, eq, ne } from 'drizzle-orm';
import { Hono } from 'hono';
import { getDb } from '../db';
import { logAfter } from '../activity';
import { fail, requireMember, type ApiEnv } from '../http';
import { inAgency } from '../membership';

export const sessions = new Hono<ApiEnv>();

/**
 * Fermer une session (A-35) : la sienne, ou celle d'un membre de l'agence pour le propriétaire (CDC § 7.3).
 * Les sessions des livreurs s'ajoutent au lot 3.
 */
sessions.post('/:id/revoke', async (c) => {
  const r = await requireMember(c);
  if ('error' in r) return r.error;
  const s = schema.session;
  const { db } = getDb();
  const [target] = await db.select({ userId: s.userId }).from(s).where(eq(s.id, c.req.param('id')));
  if (!target) return fail(c, 404, 'not_found', 'Session introuvable.');
  if (target.userId !== r.session.user.id) {
    if (!r.m.member.isOwner) return fail(c, 403, 'forbidden', 'Action réservée au propriétaire.');
    const teammates = await inAgency(r.m.agency.id, r.session.user.id, (tx) =>
      tx.select({ userId: schema.members.userId }).from(schema.members).where(eq(schema.members.agencyId, r.m.agency.id)),
    );
    if (!teammates.some((t) => t.userId === target.userId)) return fail(c, 404, 'not_found', 'Session introuvable.');
  }
  await db.delete(s).where(eq(s.id, c.req.param('id')));
  await logAfter(r, 'session.revoked', { userId: target.userId });
  return c.json({ status: 'ok' });
});

// « Déconnecter les autres appareils » : toutes ses sessions sauf celle-ci.
sessions.post('/revoke-others', async (c) => {
  const r = await requireMember(c);
  if ('error' in r) return r.error;
  const s = schema.session;
  await getDb()
    .db.delete(s)
    .where(and(eq(s.userId, r.session.user.id), ne(s.id, r.session.session.id)));
  await logAfter(r, 'session.revoked_others');
  return c.json({ status: 'ok' });
});

