'use server';
import { uuidv7 } from '@koeda/core';
import { schema } from '@koeda/db';
import { eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { audit } from './audit';
import { listAgencies, type AgencyRow } from './data';
import { getDb } from './db';
import { requireAdmin } from './guard';

type Result = { ok: true; id: string } | { ok: false; error: string };
const a_ = schema.announcements;
const text = (max: number) => z.object({ fr: z.string().trim().min(1).max(max), en: z.string().trim().max(max) });
const input = z.object({
  id: z.uuid().nullable(),
  title: text(80),
  body: text(400),
  cta: z.object({ fr: z.string().trim().max(40), en: z.string().trim().max(40) }),
  ctaUrl: z.string().trim().regex(/^(\/[a-z0-9/_-]*)?$/, 'Lien du bouton : un chemin du back-office, ex. /partners'),
  target: z.object({ kind: z.enum(['all', 'plan', 'country', 'status', 'list']), values: z.array(z.string().max(60)).max(500) }),
  startsAt: z.iso.datetime({ local: true }).nullable(),
  endsAt: z.iso.datetime({ local: true }).nullable(),
  publish: z.boolean(),
});
export type AnnouncementInput = z.input<typeof input>;

/** Agences visées par un ciblage (C-32). */
function pick(all: AgencyRow[], t: AnnouncementInput['target']) {
  if (t.kind === 'all') return all;
  return all.filter((a) => t.values.includes(t.kind === 'plan' ? a.plan : t.kind === 'country' ? a.country : t.kind === 'status' ? a.status : a.id));
}

/**
 * Brouillon ou envoi (C-32) : à l'envoi, la liste des agences est figée ; un message envoyé ne se modifie plus
 * (« Arrêter » puis « Relancer » en crée une copie). L'anglais vide reprend le français à l'affichage.
 */
export async function saveAnnouncement(raw: AnnouncementInput): Promise<Result> {
  const admin = await requireAdmin('super');
  const v = input.safeParse(raw);
  if (!v.success) return { ok: false, error: v.error.issues[0]?.message.startsWith('Lien') ? v.error.issues[0].message : 'Titre et texte en français obligatoires.' };
  const d = v.data;
  if (d.cta.fr && !d.ctaUrl) return { ok: false, error: 'Indiquez où mène le bouton (ex. /partners).' };
  const startsAt = d.startsAt ? new Date(d.startsAt) : new Date();
  const endsAt = d.endsAt ? new Date(d.endsAt) : null;
  if (endsAt && endsAt <= startsAt) return { ok: false, error: 'La fin doit suivre le début.' };
  const agencies = pick(await listAgencies(), d.target);
  if (d.publish && !agencies.length) return { ok: false, error: 'Aucune agence ne correspond à ce ciblage.' };
  const row = { title: d.title, body: d.body, cta: d.cta.fr ? d.cta : null, ctaUrl: d.cta.fr ? d.ctaUrl : null, target: d.target, agencyIds: agencies.map((a) => a.id), status: d.publish ? ('live' as const) : ('draft' as const), startsAt, endsAt };
  const id = await getDb().db.transaction(async (tx) => {
    if (d.id) {
      const [cur] = await tx.select({ status: a_.status }).from(a_).where(eq(a_.id, d.id)).for('update');
      if (cur?.status !== 'draft') return null;
      await tx.update(a_).set(row).where(eq(a_.id, d.id));
    } else await tx.insert(a_).values({ id: (d.id = uuidv7()), ...row, createdBy: admin.name });
    if (d.publish) await audit(admin, 'announcement.sent', null, { title: d.title.fr, agencies: agencies.length }, tx);
    return d.id;
  });
  if (!id) return { ok: false, error: 'Ce message est déjà envoyé : arrêtez-le puis relancez-le.' };
  revalidatePath('/alerts', 'layout');
  return { ok: true, id };
}

/** Arrêter un message en cours ou programmé (C-31). */
export async function stopAnnouncement(id: string): Promise<Result> {
  const admin = await requireAdmin('super');
  if (!z.uuid().safeParse(id).success) return { ok: false, error: 'Message introuvable.' };
  await getDb().db.transaction(async (tx) => {
    await tx.update(a_).set({ status: 'stopped', endsAt: new Date() }).where(eq(a_.id, id));
    await audit(admin, 'announcement.stopped', null, { id }, tx);
  });
  revalidatePath('/alerts', 'layout');
  return { ok: true, id };
}

/** Relancer (C-31) : copie en brouillon, à revoir avant un nouvel envoi. */
export async function relaunchAnnouncement(id: string): Promise<Result> {
  const admin = await requireAdmin('super');
  if (!z.uuid().safeParse(id).success) return { ok: false, error: 'Message introuvable.' };
  const [src] = await getDb().db.select().from(a_).where(eq(a_.id, id));
  if (!src) return { ok: false, error: 'Message introuvable.' };
  const copy = uuidv7();
  await getDb().db.insert(a_).values({ ...src, id: copy, status: 'draft', startsAt: new Date(), endsAt: null, createdBy: admin.name, createdAt: new Date() });
  revalidatePath('/alerts', 'layout');
  return { ok: true, id: copy };
}
