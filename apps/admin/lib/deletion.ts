'use server';
import { uuidv7 } from '@koeda/core';
import { schema } from '@koeda/db';
import { and, eq, inArray, like } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { audit } from './audit';
import { getDb } from './db';
import { env } from './env';
import { requireAdmin } from './guard';

type Result = { ok: true; id?: string } | { ok: false; error: string };
const DAY = 86_400_000;
const d_ = schema.deletionRequests;
const hash = (code: string) => createHmac('sha256', env().ADMIN_AUTH_SECRET).update(`deletion:${code}`).digest('hex');

/** Code à 6 chiffres envoyé au super admin (même canal que le code de connexion). */
function sendCode(email: string, code: string) {
  // shortcut: affiché dans le terminal en local ; SendPulse à brancher pour la production (comme le code de connexion).
  if (env().NODE_ENV === 'production') throw new Error("Aucun service d'e-mail configuré");
  console.info(`[e-mail local] code de suppression → ${email} : ${code}`);
}

async function issueCode(id: string, email: string) {
  const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
  await getDb().db.update(d_).set({ codeHash: hash(code), codeExpiresAt: new Date(Date.now() + 10 * 60_000), codeAttempts: 0 }).where(eq(d_.id, id));
  sendCode(email, code);
}

/**
 * Étapes 1 et 2 (C-22) : motif et nom exact de l'agence. L'agence est suspendue dès la demande ; un code est envoyé.
 * Rejouable : la même `requestId` ne crée qu'une demande.
 */
export async function requestDeletion(agencyId: string, reason: string, typedName: string, requestId: string): Promise<Result> {
  const admin = await requireAdmin('super');
  const v = z.object({ id: z.uuid(), reason: z.string().trim().min(3).max(300), rid: z.uuid() }).safeParse({ id: agencyId, reason, rid: requestId });
  if (!v.success) return { ok: false, error: 'Motif obligatoire (3 caractères au moins).' };
  const { db } = getDb();
  const [agency] = await db.select({ name: schema.agencies.name }).from(schema.agencies).where(eq(schema.agencies.id, v.data.id));
  if (!agency) return { ok: false, error: 'Agence introuvable.' };
  if (typedName.trim() !== agency.name) return { ok: false, error: `Tapez exactement « ${agency.name} ».` };
  const id = await db.transaction(async (tx) => {
    const [again] = await tx.select({ id: d_.id }).from(d_).where(eq(d_.requestId, v.data.rid));
    if (again) return again.id;
    const [open] = await tx.select({ id: d_.id }).from(d_).where(and(eq(d_.agencyId, v.data.id), inArray(d_.status, ['code', 'scheduled'])));
    if (open) return open.id;
    const rowId = uuidv7();
    await tx.insert(d_).values({ id: rowId, agencyId: v.data.id, agencyName: agency.name, reason: v.data.reason, requestedBy: admin.id, requestedByName: admin.name, requestId: v.data.rid });
    await tx.insert(schema.suspensions).values({ agencyId: v.data.id, reason: `Suppression demandée : ${v.data.reason}` }).onConflictDoNothing();
    await audit(admin, 'deletion.requested', v.data.id, { reason: v.data.reason }, tx);
    return rowId;
  });
  await issueCode(id, admin.email);
  revalidatePath('/deletions');
  return { ok: true, id };
}

/** Nouveau code (C-22, « Renvoyer »). */
export async function resendDeletionCode(id: string): Promise<Result> {
  const admin = await requireAdmin('super');
  if (!z.uuid().safeParse(id).success) return { ok: false, error: 'Demande introuvable.' };
  const [row] = await getDb().db.select({ status: d_.status }).from(d_).where(eq(d_.id, id));
  if (row?.status !== 'code') return { ok: false, error: 'Cette demande n’attend plus de code.' };
  await issueCode(id, admin.email);
  return { ok: true };
}

/** Étape 3 (C-22) : code e-mail (10 min, 5 essais) ; la suppression est alors programmée dans 7 jours, annulable. */
export async function confirmDeletion(id: string, code: string): Promise<Result> {
  const admin = await requireAdmin('super');
  if (!z.uuid().safeParse(id).success || !/^\d{6}$/.test(code)) return { ok: false, error: 'Code à 6 chiffres.' };
  return getDb().db.transaction(async (tx) => {
    const [row] = await tx.select().from(d_).where(eq(d_.id, id)).for('update');
    if (!row || row.status !== 'code' || !row.codeHash || !row.codeExpiresAt) return { ok: false as const, error: 'Cette demande n’attend plus de code.' };
    if (+row.codeExpiresAt < Date.now() || row.codeAttempts >= 5) return { ok: false as const, error: 'Code expiré ou trop d’essais : demandez un nouveau code.' };
    const ok = timingSafeEqual(Buffer.from(hash(code)), Buffer.from(row.codeHash));
    if (!ok) {
      await tx.update(d_).set({ codeAttempts: row.codeAttempts + 1 }).where(eq(d_.id, id));
      return { ok: false as const, error: `Ce code est incorrect. ${Math.max(0, 4 - row.codeAttempts)} essai(s) restant(s).` };
    }
    await tx.update(d_).set({ status: 'scheduled', codeHash: null, executeAt: new Date(Date.now() + 7 * DAY) }).where(eq(d_.id, id));
    await audit(admin, 'deletion.scheduled', row.agencyId, { executeAt: new Date(Date.now() + 7 * DAY).toISOString() }, tx);
    revalidatePath('/deletions');
    return { ok: true as const };
  });
}

/** Annulation pendant le délai (C-22) : la demande est close et l'agence réactivée, intacte. */
export async function cancelDeletion(id: string): Promise<Result> {
  const admin = await requireAdmin('super');
  if (!z.uuid().safeParse(id).success) return { ok: false, error: 'Demande introuvable.' };
  await getDb().db.transaction(async (tx) => {
    const [row] = await tx.select().from(d_).where(eq(d_.id, id)).for('update');
    if (!row || (row.status !== 'code' && row.status !== 'scheduled')) return;
    await tx.update(d_).set({ status: 'cancelled', cancelledAt: new Date(), cancelledByName: admin.name, codeHash: null }).where(eq(d_.id, id));
    // seule la suspension posée par la demande est levée ; une suspension antérieure (fraude…) reste
    if (row.agencyId) await tx.delete(schema.suspensions).where(and(eq(schema.suspensions.agencyId, row.agencyId), like(schema.suspensions.reason, 'Suppression demandée : %')));
    await audit(admin, 'deletion.cancelled', row.agencyId, {}, tx);
  });
  revalidatePath('/', 'layout');
  return { ok: true };
}
