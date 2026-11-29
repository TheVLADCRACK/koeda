import { limitReached } from '../billing';
import { can, canGrantAll, checkPhone, normalizePermissions, uuidv7 } from '@koeda/core';
import { schema } from '@koeda/db';
import { and, eq, isNull } from 'drizzle-orm';
import { Hono, type Context } from 'hono';
import { z } from 'zod';
import { getDb } from '../db';
import { sendInviteEmail } from '../email';
import { env } from '../env';
import { logAfter } from '../activity';
import { fail, requireMember, type ApiEnv } from '../http';
import { INVITE_DAYS, newInviteToken } from '../invite-token';
import { inAgency } from '../membership';

const name = z.string().trim().min(1).max(80);
const perms = z.array(z.string().max(40)).max(60);
const roleLabel = z.string().trim().min(1).max(40);

export const team = new Hono<ApiEnv>();

/** Gestion de l'équipe : permission « Utilisateurs et permissions », sans élévation de droits. */
async function manager(c: Context<ApiEnv>, requested: readonly string[] = []) {
  const r = await requireMember(c);
  if ('error' in r) return r;
  if (!can(r.actor, 'settings.team')) return { error: fail(c, 403, 'forbidden', 'Permission manquante.') } as const;
  if (!canGrantAll(r.actor, requested)) return { error: fail(c, 403, 'forbidden', 'Permission non délégable.') } as const;
  return r;
}

const inviteUrl = (token: string) => `${new URL(env().BETTER_AUTH_URL).origin}/join?token=${token}`;

const inviteBody = z.object({
  firstName: name,
  lastName: name,
  phone: z.string().max(32),
  email: z.email().max(254).transform((e) => e.toLowerCase()),
  roleLabel,
  permissions: perms,
});

team.post('/invitations', async (c) => {
  const body = inviteBody.safeParse(await c.req.json().catch(() => null));
  if (!body.success) return fail(c, 400, 'invalid_body', 'Champ invalide.', { field: String(body.error.issues[0]?.path[0] ?? 'form') });
  const r = await manager(c, body.data.permissions);
  if ('error' in r) return r.error;
  const phone = checkPhone(body.data.phone, r.m.agency.countryCode);
  if (!phone.ok) return fail(c, 400, 'invalid_body', 'Numéro invalide.', { field: 'phone', reason: phone.reason });

  // V1 : une personne n'appartient qu'à une agence ; un compte existant ne peut pas être invité.
  const [existing] = await getDb().db.select({ id: schema.user.id }).from(schema.user).where(eq(schema.user.email, body.data.email));
  if (existing) return fail(c, 409, 'email_taken', 'Cette adresse a déjà un compte Koeda.', { field: 'email' });

  const { token, hash } = newInviteToken();
  try {
    const limit = await inAgency(r.m.agency.id, r.session.user.id, async (tx) => {
      if (await limitReached(tx, r.m.agency.id, 'users')) return true;
      await tx.insert(schema.invitations).values({
        id: uuidv7(),
        agencyId: r.m.agency.id,
        email: body.data.email,
        firstName: body.data.firstName,
        lastName: body.data.lastName,
        phone: phone.e164,
        roleLabel: body.data.roleLabel,
        permissions: normalizePermissions(body.data.permissions),
        tokenHash: hash,
        expiresAt: new Date(Date.now() + INVITE_DAYS * 86_400_000),
        invitedBy: r.session.user.id,
      });
      return false;
    });
    if (limit) return fail(c, 409, 'plan_limit', 'Limite d’utilisateurs de votre formule atteinte.');
  } catch (error) {
    if ((error as { cause?: { code?: string } }).cause?.code === '23505') {
      return fail(c, 409, 'already_invited', 'Une invitation est déjà en attente pour cette adresse.', { field: 'email' });
    }
    throw error;
  }
  await logAfter(r, 'team.invite', { name: `${body.data.firstName} ${body.data.lastName}`, role: body.data.roleLabel });
  const url = inviteUrl(token);
  void sendInviteEmail(body.data.email, r.m.agency.name, url).catch((e: unknown) =>
    console.error(JSON.stringify({ level: 'error', message: "envoi de l'invitation échoué", cause: String(e) })),
  );
  // Le lien n'est montré qu'une fois, au propriétaire, pour le partager par WhatsApp s'il le souhaite.
  return c.json({ status: 'ok', url }, 201);
});

const pending = (agencyId: string, id: string) =>
  and(
    eq(schema.invitations.id, id),
    eq(schema.invitations.agencyId, agencyId),
    isNull(schema.invitations.acceptedAt),
    isNull(schema.invitations.revokedAt),
  );

team.post('/invitations/:id/resend', async (c) => {
  const r = await manager(c);
  if ('error' in r) return r.error;
  const { token, hash } = newInviteToken();
  const [inv] = await inAgency(r.m.agency.id, r.session.user.id, (tx) =>
    tx
      .update(schema.invitations)
      .set({ tokenHash: hash, expiresAt: new Date(Date.now() + INVITE_DAYS * 86_400_000) })
      .where(pending(r.m.agency.id, c.req.param('id')))
      .returning({ email: schema.invitations.email }),
  );
  if (!inv) return fail(c, 404, 'not_found', 'Invitation introuvable.');
  const url = inviteUrl(token); // l'ancien lien ne fonctionne plus
  void sendInviteEmail(inv.email, r.m.agency.name, url).catch((e: unknown) =>
    console.error(JSON.stringify({ level: 'error', message: "envoi de l'invitation échoué", cause: String(e) })),
  );
  return c.json({ status: 'ok', url });
});

team.post('/invitations/:id/revoke', async (c) => {
  const r = await manager(c);
  if ('error' in r) return r.error;
  const rows = await inAgency(r.m.agency.id, r.session.user.id, (tx) =>
    tx.update(schema.invitations).set({ revokedAt: new Date() }).where(pending(r.m.agency.id, c.req.param('id'))).returning({ id: schema.invitations.id }),
  );
  if (rows.length) await logAfter(r, 'team.invite_revoked');
  return rows.length ? c.json({ status: 'ok' }) : fail(c, 404, 'not_found', 'Invitation introuvable.');
});

const permsBody = z.object({ permissions: perms, roleLabel: roleLabel.optional() });

team.put('/members/:id/permissions', async (c) => {
  const body = permsBody.safeParse(await c.req.json().catch(() => null));
  if (!body.success) return fail(c, 400, 'invalid_body', 'Permissions invalides.');
  const r = await manager(c, body.data.permissions);
  if ('error' in r) return r.error;
  const id = c.req.param('id');
  if (id === r.m.member.id) return fail(c, 403, 'forbidden', 'Vous ne pouvez pas modifier vos propres permissions.');
  const m = schema.members;
  const rows = await inAgency(r.m.agency.id, r.session.user.id, (tx) =>
    tx
      .update(m)
      .set({
        permissions: normalizePermissions(body.data.permissions),
        ...(body.data.roleLabel && { roleLabel: body.data.roleLabel }),
        updatedAt: new Date(),
      })
      .where(and(eq(m.id, id), eq(m.agencyId, r.m.agency.id), eq(m.isOwner, false)))
      .returning({ id: m.id }),
  );
  if (rows.length) await logAfter(r, 'team.permissions', { memberId: id, role: body.data.roleLabel ?? null, count: body.data.permissions.length });
  return rows.length ? c.json({ status: 'ok' }) : fail(c, 404, 'not_found', 'Utilisateur introuvable.');
});

// Retrait d'un employé : son accès et toutes ses sessions sont supprimés ; son compte reste.
team.delete('/members/:id', async (c) => {
  const r = await manager(c);
  if ('error' in r) return r.error;
  const id = c.req.param('id');
  if (id === r.m.member.id) return fail(c, 403, 'forbidden', 'Vous ne pouvez pas vous retirer vous-même.');
  const m = schema.members;
  const removed = await inAgency(r.m.agency.id, r.session.user.id, async (tx) => {
    const [row] = await tx
      .delete(m)
      .where(and(eq(m.id, id), eq(m.agencyId, r.m.agency.id)))
      .returning({ userId: m.userId });
    if (row) await tx.delete(schema.session).where(eq(schema.session.userId, row.userId));
    return row;
  });
  if (removed) await logAfter(r, 'team.removed', { userId: removed.userId });
  return removed ? c.json({ status: 'ok' }) : fail(c, 404, 'not_found', 'Utilisateur introuvable.');
});

const templateBody = z.object({ name: roleLabel, permissions: perms });

team.post('/templates', async (c) => {
  const body = templateBody.safeParse(await c.req.json().catch(() => null));
  if (!body.success) return fail(c, 400, 'invalid_body', 'Modèle invalide.');
  const r = await manager(c, body.data.permissions);
  if ('error' in r) return r.error;
  try {
    await inAgency(r.m.agency.id, r.session.user.id, (tx) =>
      tx.insert(schema.roleTemplates).values({
        id: uuidv7(),
        agencyId: r.m.agency.id,
        name: body.data.name,
        permissions: normalizePermissions(body.data.permissions),
      }),
    );
  } catch (error) {
    if ((error as { cause?: { code?: string } }).cause?.code === '23505') {
      return fail(c, 409, 'name_taken', 'Un modèle porte déjà ce nom.', { field: 'name' });
    }
    throw error;
  }
  return c.json({ status: 'ok' }, 201);
});

team.patch('/templates/:id', async (c) => {
  const body = z.object({ name: roleLabel }).safeParse(await c.req.json().catch(() => null));
  if (!body.success) return fail(c, 400, 'invalid_body', 'Nom invalide.');
  const r = await manager(c);
  if ('error' in r) return r.error;
  const t = schema.roleTemplates;
  try {
    const rows = await inAgency(r.m.agency.id, r.session.user.id, (tx) =>
      tx
        .update(t)
        .set({ name: body.data.name, updatedAt: new Date() })
        .where(and(eq(t.id, c.req.param('id')), eq(t.agencyId, r.m.agency.id)))
        .returning({ id: t.id }),
    );
    return rows.length ? c.json({ status: 'ok' }) : fail(c, 404, 'not_found', 'Modèle introuvable.');
  } catch (error) {
    if ((error as { cause?: { code?: string } }).cause?.code === '23505') {
      return fail(c, 409, 'name_taken', 'Un modèle porte déjà ce nom.', { field: 'name' });
    }
    throw error;
  }
});

// Supprimer un modèle ne modifie personne : les utilisateurs gardent leurs cases cochées (CDC § 5.2).
team.delete('/templates/:id', async (c) => {
  const r = await manager(c);
  if ('error' in r) return r.error;
  const t = schema.roleTemplates;
  const rows = await inAgency(r.m.agency.id, r.session.user.id, (tx) =>
    tx.delete(t).where(and(eq(t.id, c.req.param('id')), eq(t.agencyId, r.m.agency.id))).returning({ id: t.id }),
  );
  return rows.length ? c.json({ status: 'ok' }) : fail(c, 404, 'not_found', 'Modèle introuvable.');
});

