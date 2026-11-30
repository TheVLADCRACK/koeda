'use server';
import { addDays, uuidv7, type Subscription } from '@koeda/core';
import { schema } from '@koeda/db';
import { and, eq, isNull, sql } from 'drizzle-orm';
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
export async function startMaintenance(input: { scope: 'platform' | 'payments' | 'backoffice' | 'partner' | 'driver'; fr: string; en: string; reason: string; startsAt?: string | null; endsAt: string | null }): Promise<Result> {
  const admin = await requireAdmin('super');
  const v = z
    .object({ scope: z.enum(['platform', 'payments', 'backoffice', 'partner', 'driver']), fr: z.string().trim().min(5).max(300), en: z.string().trim().min(5).max(300), reason: z.string().trim().max(300), startsAt: z.iso.datetime({ local: true }).nullable().optional(), endsAt: z.iso.datetime({ local: true }).nullable() })
    .safeParse(input);
  if (!v.success) return { ok: false, error: 'Message en français et en anglais obligatoire (5 caractères au moins).' };
  const d = v.data;
  await getDb().db.transaction(async (tx) => {
    await tx.insert(schema.maintenance).values({ id: uuidv7(), scope: d.scope, message: { fr: d.fr, en: d.en }, reason: d.reason || null, startsAt: d.startsAt ? new Date(d.startsAt) : new Date(), endsAt: d.endsAt ? new Date(d.endsAt) : null, createdBy: admin.name });
    await audit(admin, d.startsAt ? 'maintenance.scheduled' : 'maintenance.started', null, { scope: d.scope, reason: d.reason, startsAt: d.startsAt ?? null }, tx);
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
  revalidatePath('/settings', 'layout');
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
  revalidatePath('/settings', 'layout');
  return { ok: true };
}

/** Export CSV (C-05, C-11, C-13) : généré dans le navigateur, seule l'action est journalisée. */
export async function logExport(what: 'agencies' | 'accounts' | 'payments' | 'journal' | 'onboarding' | 'logs', rows: number): Promise<Result> {
  const admin = await requireAdmin();
  if (!['agencies', 'accounts', 'payments', 'journal', 'onboarding', 'logs'].includes(what) || !Number.isInteger(rows) || rows < 0 || rows > 100_000) return { ok: false, error: 'Export invalide.' };
  await audit(admin, 'export', null, { what, rows });
  return { ok: true };
}

/** Couper toutes les sessions d'un compte (C-10, C-11) : incident de sécurité, journalisé. */
export async function revokeSessions(kind: 'user' | 'driver', accountId: string): Promise<{ ok: true; n: number } | { ok: false; error: string }> {
  const admin = await requireAdmin('super');
  if (!id.safeParse(accountId).success && !/^[\w-]{8,64}$/.test(accountId)) return { ok: false, error: 'Compte introuvable.' };
  const n = await getDb().db.transaction(async (tx) => {
    if (kind === 'driver') {
      const ds = schema.driverSessions;
      const rows = await tx.update(ds).set({ revokedAt: new Date() }).where(and(eq(ds.driverId, accountId), isNull(ds.revokedAt))).returning({ agencyId: ds.agencyId });
      await audit(admin, 'sessions.revoked', rows[0]?.agencyId ?? null, { kind, accountId, n: rows.length }, tx);
      return rows.length;
    }
    const rows = await tx.delete(schema.session).where(eq(schema.session.userId, accountId)).returning({ id: schema.session.id });
    await audit(admin, 'sessions.revoked', null, { kind, accountId, n: rows.length }, tx);
    return rows.length;
  });
  revalidatePath('/accounts');
  return { ok: true, n };
}

/**
 * Aiguillage des paiements (C-14, décision du 30/11) : automatique (KPay puis SasPay en relais), ou un prestataire forcé.
 * « Rétablir KPay » efface la panne détectée. Journalisé.
 */
export async function setPaymentRouting(mode: 'auto' | 'kpay' | 'saspay' | 'restore'): Promise<Result> {
  const admin = await requireAdmin('super');
  if (!['auto', 'kpay', 'saspay', 'restore'].includes(mode)) return { ok: false, error: 'Réglage inconnu.' };
  const r = schema.paymentRouting;
  await getDb().db.transaction(async (tx) => {
    await tx
      .update(r)
      .set(mode === 'restore' ? { kpayDownUntil: null, kpayDownReason: null, updatedBy: admin.name, updatedAt: new Date() } : { mode, updatedBy: admin.name, updatedAt: new Date() })
      .where(eq(r.id, 1));
    await audit(admin, mode === 'restore' ? 'payments.kpay_restored' : 'payments.routing', null, mode === 'restore' ? {} : { mode }, tx);
  });
  revalidatePath('/billing/control');
  return { ok: true };
}

/** « Vérifier maintenant » / « Relire » (C-14) : demande au worker de relire chez le prestataire (un paiement ou tous). */
export async function recheckPayments(paymentId?: string): Promise<Result> {
  const admin = await requireAdmin();
  if (paymentId && !id.safeParse(paymentId).success) return { ok: false, error: 'Paiement introuvable.' };
  await getDb().db.execute(sql`select pg_notify('koeda_jobs', ${JSON.stringify({ job: 'payments.recheck', paymentId: paymentId ?? null })})`);
  await audit(admin, 'payments.recheck', null, { paymentId: paymentId ?? 'all' });
  return { ok: true };
}

/** Pilotage technique (C-34) : lancer une tâche maintenant, ou abandonner les travaux en échec. Journalisé. */
export async function runWorkerJob(job: 'payments.recheck' | 'deletions.execute' | 'monitor.purge' | 'monitor.tick' | 'failed.clear'): Promise<Result> {
  const admin = await requireAdmin('super');
  if (!['payments.recheck', 'deletions.execute', 'monitor.purge', 'monitor.tick', 'failed.clear'].includes(job)) return { ok: false, error: 'Tâche inconnue.' };
  const payload = job === 'payments.recheck' ? { job, paymentId: null } : { job };
  await getDb().db.execute(sql`select pg_notify('koeda_jobs', ${JSON.stringify(payload)})`);
  await audit(admin, job === 'failed.clear' ? 'worker.failed_cleared' : 'worker.job_run', null, { job });
  revalidatePath('/monitoring/tech');
  return { ok: true };
}
