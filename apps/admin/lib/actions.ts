'use server';
import { addDays, uuidv7, type Subscription } from '@koeda/core';
import { schema } from '@koeda/db';
import { eq, sql } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { audit } from './audit';
import { getDb } from './db';
import { requireAdmin } from './guard';

type Result = { ok: true } | { ok: false; error: string };
const id = z.uuid();
const reason = z.string().trim().min(3).max(300);

/**
 * Offrir des jours / prolonger l'essai (C-08, C-12) : 1 à 365 jours depuis l'échéance (ou aujourd'hui si passée),
 * motif obligatoire ; la même `requestId` ne s'applique qu'une fois (double clic sans effet).
 */
export async function offerDays(agencyIds: string[], days: number, why: string, requestId: string): Promise<Result> {
  const admin = await requireAdmin('super');
  const v = z.object({ ids: z.array(id).min(1).max(100), days: z.number().int().min(1).max(365), why: reason, rid: z.uuid() }).safeParse({ ids: agencyIds, days, why, rid: requestId });
  if (!v.success) return { ok: false, error: 'Vérifiez le nombre de jours (1 à 365) et le motif.' };
  const s = schema.subscriptions;
  await getDb().db.transaction(async (tx) => {
    for (const [i, agencyId] of v.data.ids.entries()) {
      // Clé d'idempotence par agence : même demande rejouée = aucune écriture.
      const rid = i === 0 ? v.data.rid : uuidv7FromRequest(v.data.rid, i);
      const [first] = await tx.insert(schema.adminAudit).values({ id: uuidv7(), actorId: admin.id, actorName: admin.name, kind: 'agency.days_offered', agencyId, data: { days: v.data.days, reason: v.data.why }, requestId: rid }).onConflictDoNothing().returning({ id: schema.adminAudit.id });
      if (!first) continue;
      const [row] = await tx.select().from(s).where(eq(s.agencyId, agencyId)).for('update');
      if (!row) continue;
      const sub: Subscription = { plan: row.plan, trialEndsAt: +row.trialEndsAt, paidUntil: row.paidUntil ? +row.paidUntil : null, lastMonths: row.lastMonths, nextPlan: row.nextPlan, nextPlanAt: row.nextPlanAt ? +row.nextPlanAt : null };
      const next = addDays(sub, v.data.days, Date.now());
      await tx.update(s).set({ trialEndsAt: new Date(next.trialEndsAt), paidUntil: next.paidUntil === null ? null : new Date(next.paidUntil), updatedAt: new Date() }).where(eq(s.agencyId, agencyId));
      await tx.insert(schema.subscriptionEvents).values({ id: uuidv7(), agencyId, kind: 'days_offered', days: v.data.days, reason: v.data.why });
    }
  });
  revalidatePath('/', 'layout');
  return { ok: true };
}

/** Dérive une clé stable par agence à partir de la clé de la demande (lot de plusieurs agences). */
function uuidv7FromRequest(rid: string, i: number) {
  return `${rid.slice(0, 24)}${(parseInt(rid.slice(24), 16) + i).toString(16).padStart(12, '0').slice(-12)}`;
}

/** Suspendre (motif obligatoire) ou réactiver une agence (C-10) : effet immédiat côté agence. */
export async function setSuspension(agencyId: string, why: string | null): Promise<Result> {
  const admin = await requireAdmin('super');
  if (!id.safeParse(agencyId).success || (why !== null && !reason.safeParse(why).success)) return { ok: false, error: 'Motif obligatoire (3 caractères au moins).' };
  await getDb().db.transaction(async (tx) => {
    if (why === null) await tx.delete(schema.suspensions).where(eq(schema.suspensions.agencyId, agencyId));
    else await tx.insert(schema.suspensions).values({ agencyId, reason: why.trim() }).onConflictDoUpdate({ target: schema.suspensions.agencyId, set: { reason: why.trim() } });
    await audit(admin, why === null ? 'agency.reactivated' : 'agency.suspended', agencyId, why === null ? {} : { reason: why.trim() }, tx);
  });
  revalidatePath('/', 'layout');
  return { ok: true };
}

/** Note interne (invisible de l'agence). */
export async function addNote(agencyId: string, text: string): Promise<Result> {
  const admin = await requireAdmin();
  const t = z.string().trim().min(1).max(2000).safeParse(text);
  if (!id.safeParse(agencyId).success || !t.success) return { ok: false, error: 'Note vide ou trop longue.' };
  await getDb().db.insert(schema.agencyNotes).values({ id: uuidv7(), agencyId, authorName: admin.name, text: t.data });
  revalidatePath(`/agencies/${agencyId}`);
  return { ok: true };
}

/** Maintenance (C-21) : activer (plateforme ou paiements) ou rétablir. */
export async function startMaintenance(input: { scope: 'platform' | 'payments'; fr: string; en: string; reason: string; endsAt: string | null }): Promise<Result> {
  const admin = await requireAdmin('super');
  const v = z
    .object({ scope: z.enum(['platform', 'payments']), fr: z.string().trim().min(5).max(300), en: z.string().trim().min(5).max(300), reason: z.string().trim().max(300), endsAt: z.iso.datetime({ local: true }).nullable() })
    .safeParse(input);
  if (!v.success) return { ok: false, error: 'Message en français et en anglais obligatoire (5 caractères au moins).' };
  const d = v.data;
  await getDb().db.transaction(async (tx) => {
    await tx.insert(schema.maintenance).values({ id: uuidv7(), scope: d.scope, message: { fr: d.fr, en: d.en }, reason: d.reason || null, startsAt: new Date(), endsAt: d.endsAt ? new Date(d.endsAt) : null, createdBy: admin.name });
    await audit(admin, 'maintenance.started', null, { scope: d.scope, reason: d.reason }, tx);
  });
  revalidatePath('/', 'layout');
  return { ok: true };
}

export async function endMaintenance(maintenanceId: string): Promise<Result> {
  const admin = await requireAdmin('super');
  if (!id.safeParse(maintenanceId).success) return { ok: false, error: 'Maintenance introuvable.' };
  await getDb().db.transaction(async (tx) => {
    await tx.update(schema.maintenance).set({ endedAt: new Date() }).where(eq(schema.maintenance.id, maintenanceId));
    await audit(admin, 'maintenance.ended', null, {}, tx);
  });
  revalidatePath('/', 'layout');
  return { ok: true };
}

/** Statut d'une erreur regroupée (C-19). */
export async function setErrorStatus(errorId: string, status: 'open' | 'resolved' | 'ignored'): Promise<Result> {
  const admin = await requireAdmin();
  if (!id.safeParse(errorId).success || !['open', 'resolved', 'ignored'].includes(status)) return { ok: false, error: 'Statut invalide.' };
  await getDb().db.update(schema.errorGroups).set({ status }).where(eq(schema.errorGroups.id, errorId));
  await audit(admin, 'error.status', null, { errorId, status });
  revalidatePath('/monitoring');
  return { ok: true };
}

/** Nouveau prix (C-24) : historisé, ne touche que les nouveaux paiements. */
export async function setPrice(plan: 'essentiel' | 'pro' | 'business', currency: 'XAF' | 'XOF', monthly: number): Promise<Result> {
  const admin = await requireAdmin('super');
  const v = z.object({ plan: z.enum(['essentiel', 'pro', 'business']), currency: z.enum(['XAF', 'XOF']), monthly: z.number().int().min(100).max(10_000_000) }).safeParse({ plan, currency, monthly });
  if (!v.success) return { ok: false, error: 'Prix invalide.' };
  const pp = schema.planPrices;
  // Historique en ajout seulement : un prix par jour et par formule (la console ne modifie jamais un prix passé).
  const done = await getDb().db.transaction(async (tx) => {
    const [row] = await tx.insert(pp).values({ plan: v.data.plan, currencyCode: v.data.currency, monthly: v.data.monthly, validFrom: sql`current_date` as unknown as string }).onConflictDoNothing().returning({ plan: pp.plan });
    if (row) await audit(admin, 'price.changed', null, v.data, tx);
    return !!row;
  });
  if (!done) return { ok: false, error: 'Ce prix a déjà été changé aujourd’hui. Réessayez demain.' };
  revalidatePath('/settings');
  return { ok: true };
}

/** Administrateurs (C-28) : changer le rôle ou retirer ; jamais soi-même (il reste toujours un super admin). */
export async function setAdminRole(adminId: string, role: 'super_admin' | 'support' | null): Promise<Result> {
  const me = await requireAdmin('super');
  if (!id.safeParse(adminId).success || adminId === me.id) return { ok: false, error: 'Vous ne pouvez pas modifier votre propre accès.' };
  const u = schema.adminUser;
  await getDb().db.transaction(async (tx) => {
    const [target] = await tx.select({ email: u.email }).from(u).where(eq(u.id, adminId));
    if (!target) return;
    if (role === null) await tx.delete(u).where(eq(u.id, adminId));
    else await tx.update(u).set({ role, updatedAt: new Date() }).where(eq(u.id, adminId));
    await audit(me, role === null ? 'admin.removed' : 'admin.role', null, { email: target.email, ...(role && { role }) }, tx);
  });
  revalidatePath('/settings');
  return { ok: true };
}
