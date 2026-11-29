import { uuidv7 } from '@koeda/core';
import { schema } from '@koeda/db';
import { and, desc, eq, isNull, lt } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import { fail, parseBody, requireMember, type ApiEnv } from '../http';
import { inAgency } from '../membership';

/** Centre de notifications (A-36) et préférences (A-47) : chacun ne voit que les siennes (RLS). */
export const notifications = new Hono<ApiEnv>();
const n = schema.notifications;

/** Liste (50 dernières) ; les notifications de plus de 30 jours sont effacées au passage (aucune tâche). */
notifications.get('/', async (c) => {
  const r = await requireMember(c);
  if ('error' in r) return r.error;
  const rows = await inAgency(r.m.agency.id, r.session.user.id, async (tx) => {
    await tx.delete(n).where(and(eq(n.userId, r.session.user.id), lt(n.createdAt, new Date(Date.now() - 30 * 86_400_000))));
    return tx.select({ id: n.id, kind: n.kind, data: n.data, link: n.link, read: n.readAt, at: n.createdAt }).from(n).where(eq(n.userId, r.session.user.id)).orderBy(desc(n.createdAt)).limit(50);
  });
  return c.json({ items: rows.map((x) => ({ ...x, read: !!x.read, at: x.at.toISOString() })) });
});

notifications.post('/read', async (c) => {
  const r = await requireMember(c);
  if ('error' in r) return r.error;
  await inAgency(r.m.agency.id, r.session.user.id, (tx) => tx.update(n).set({ readAt: new Date() }).where(and(eq(n.userId, r.session.user.id), isNull(n.readAt))));
  return c.json({ status: 'ok' });
});

/** Supprimer une notification (croix, balayage) ou toutes (corbeille, après confirmation). */
notifications.delete('/:id?', async (c) => {
  const r = await requireMember(c);
  if ('error' in r) return r.error;
  const id = c.req.param('id');
  if (id && !z.uuid().safeParse(id).success) return fail(c, 404, 'not_found', 'Notification introuvable.');
  await inAgency(r.m.agency.id, r.session.user.id, (tx) => tx.delete(n).where(and(eq(n.userId, r.session.user.id), id ? eq(n.id, id) : undefined)));
  return c.json({ status: 'ok' });
});

/** Abonnement Web Push de ce navigateur (adresse https du service push du navigateur seulement). */
notifications.post('/push', async (c) => {
  const b = await parseBody(c, z.object({ endpoint: z.url().startsWith('https://').max(1000), keys: z.object({ p256dh: z.string().min(20).max(200), auth: z.string().min(8).max(100) }) }));
  if ('error' in b) return b.error;
  const r = await requireMember(c);
  if ('error' in r) return r.error;
  const s = schema.pushSubscriptions;
  await inAgency(r.m.agency.id, r.session.user.id, async (tx) => {
    await tx.delete(s).where(eq(s.endpoint, b.data.endpoint)); // le même navigateur ne s'abonne qu'une fois
    await tx.insert(s).values({ id: uuidv7(), agencyId: r.m.agency.id, userId: r.session.user.id, endpoint: b.data.endpoint, p256dh: b.data.keys.p256dh, auth: b.data.keys.auth, userAgent: c.req.header('user-agent')?.slice(0, 200) });
  });
  return c.json({ status: 'ok' }, 201);
});

notifications.delete('/push/subscription', async (c) => {
  const b = await parseBody(c, z.object({ endpoint: z.string().max(1000) }));
  if ('error' in b) return b.error;
  const r = await requireMember(c);
  if ('error' in r) return r.error;
  const s = schema.pushSubscriptions;
  await inAgency(r.m.agency.id, r.session.user.id, (tx) => tx.delete(s).where(and(eq(s.endpoint, b.data.endpoint), eq(s.userId, r.session.user.id))));
  return c.json({ status: 'ok' });
});

const KEYS = ['partner_order', 'order_waiting', 'reminder_due', 'cash_gap', 'support_reply', 'subscription'] as const;
const channel = z.object({ sound: z.boolean().optional(), browser: z.boolean().optional(), email: z.boolean().optional() });

notifications.put('/prefs', async (c) => {
  const b = await parseBody(c, z.object({ prefs: z.partialRecord(z.enum(KEYS), channel) }));
  if ('error' in b) return b.error;
  const r = await requireMember(c);
  if ('error' in r) return r.error;
  const p = schema.notificationPrefs;
  await inAgency(r.m.agency.id, r.session.user.id, (tx) =>
    tx.insert(p).values({ agencyId: r.m.agency.id, userId: r.session.user.id, prefs: b.data.prefs }).onConflictDoUpdate({ target: p.userId, set: { prefs: b.data.prefs, updatedAt: new Date() } }),
  );
  return c.json({ status: 'ok' });
});
