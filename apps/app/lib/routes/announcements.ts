import { uuidv7 } from '@koeda/core';
import { schema } from '@koeda/db';
import { and, arrayContains, desc, eq, gt, isNull, lte, or, sql } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import { getDb } from '../db';
import { fail, parseBody, requireMember, type ApiEnv } from '../http';
import { inAgency } from '../membership';

/**
 * Centre d'alertes (C-31, CDC § 8.17.8) : le message en cours pour l'agence que l'utilisateur n'a encore ni fermé
 * ni ouvert ; il s'affiche une fois, à la prochaine ouverture du back-office.
 */
export const announcements = new Hono<ApiEnv>();
const a_ = schema.announcements;
const e_ = schema.announcementEvents;

announcements.get('/current', async (c) => {
  const r = await requireMember(c);
  if ('error' in r) return r.error;
  const now = new Date();
  const live = await getDb()
    .db.select({ id: a_.id, title: a_.title, body: a_.body, cta: a_.cta, ctaUrl: a_.ctaUrl })
    .from(a_)
    .where(and(eq(a_.status, 'live'), lte(a_.startsAt, now), or(isNull(a_.endsAt), gt(a_.endsAt, now)), arrayContains(a_.agencyIds, [r.m.agency.id])))
    .orderBy(desc(a_.startsAt))
    .limit(5);
  if (!live.length) return c.json({ item: null });
  const done = await inAgency(r.m.agency.id, r.session.user.id, (tx) => tx.select({ id: e_.announcementId }).from(e_).where(and(eq(e_.userId, r.session.user.id), sql`${e_.kind} in ('click', 'dismiss')`)));
  const item = live.find((x) => !done.some((d) => d.id === x.id)) ?? null;
  const lang = (r.session.user as { locale?: string }).locale === 'en' ? 'en' : 'fr';
  const t = (v: { fr: string; en: string } | null) => (v ? v[lang] || v.fr : null);
  return c.json({ item: item && { id: item.id, title: t(item.title), body: t(item.body), cta: t(item.cta), ctaUrl: item.ctaUrl } });
});

/** Vue, clic ou fermeture : une seule fois par utilisateur et par type (rejouable). */
announcements.post('/:id/event', async (c) => {
  const b = await parseBody(c, z.object({ kind: z.enum(['view', 'click', 'dismiss']) }));
  if ('error' in b) return b.error;
  const id = z.uuid().safeParse(c.req.param('id'));
  if (!id.success) return fail(c, 404, 'not_found', 'Message introuvable.');
  const r = await requireMember(c);
  if ('error' in r) return r.error;
  const [ann] = await getDb().db.select({ id: a_.id }).from(a_).where(and(eq(a_.id, id.data), arrayContains(a_.agencyIds, [r.m.agency.id])));
  if (!ann) return fail(c, 404, 'not_found', 'Message introuvable.');
  await inAgency(r.m.agency.id, r.session.user.id, (tx) => tx.insert(e_).values({ id: uuidv7(), agencyId: r.m.agency.id, userId: r.session.user.id, announcementId: id.data, kind: b.data.kind }).onConflictDoNothing());
  return c.json({ status: 'ok' });
});
