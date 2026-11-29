import { isPasswordAcceptable, uuidv7 } from '@koeda/core';
import { schema } from '@koeda/db';
import { and, eq, gt, isNull, sql } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import { getAuth } from '../auth';
import { getDb } from '../db';
import { fail, type ApiEnv } from '../http';
import { hashInviteToken } from '../invite-token';

const acceptBody = z.object({
  token: z.string().min(20).max(100),
  password: z.string().max(128),
  acceptTerms: z.literal(true),
  marketingOptIn: z.boolean(),
  locale: z.enum(['fr', 'en']),
});

export const invitations = new Hono<ApiEnv>();

/**
 * Acceptation d'une invitation (A-33) : crée le compte de l'employé avec son mot de passe, l'ajoute à l'agence
 * et ouvre sa session. Le lien prouve l'adresse e-mail : pas de code de vérification en plus.
 */
invitations.post('/accept', async (c) => {
  const body = acceptBody.safeParse(await c.req.json().catch(() => null));
  if (!body.success) return fail(c, 400, 'invalid_body', 'Champ invalide.', { field: String(body.error.issues[0]?.path[0] ?? 'form') });
  if (!isPasswordAcceptable(body.data.password)) return fail(c, 400, 'weak_password', 'Mot de passe trop faible.', { field: 'password' });

  const { db } = getDb();
  const auth = getAuth();
  const ctx = await auth.$context;
  const inv = schema.invitations;
  const userId = uuidv7();
  const passwordHash = await ctx.password.hash(body.data.password);

  // Une seule transaction : l'invitation est consommée seulement si le compte et l'adhésion sont créés.
  const result = await db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.invite_token', ${hashInviteToken(body.data.token)}, true),
                                set_config('app.actor_id', ${userId}, true),
                                set_config('app.agency_id', '00000000-0000-0000-0000-000000000000', true)`);
    const [invite] = await tx
      .select()
      .from(inv)
      .where(and(isNull(inv.acceptedAt), isNull(inv.revokedAt), gt(inv.expiresAt, new Date())))
      .for('update');
    if (!invite) return { error: 'invalid_invitation' as const };
    const [taken] = await tx.select({ id: schema.user.id }).from(schema.user).where(eq(schema.user.email, invite.email));
    if (taken) return { error: 'email_taken' as const };
    await tx.execute(sql`select set_config('app.agency_id', ${invite.agencyId}, true)`);
    const [agency] = await tx
      .select({ country: schema.agencies.countryCode })
      .from(schema.agencies)
      .where(eq(schema.agencies.id, invite.agencyId));
    const now = new Date();
    await tx.insert(schema.user).values({
      id: userId,
      name: `${invite.firstName} ${invite.lastName}`,
      email: invite.email,
      emailVerified: true,
      firstName: invite.firstName,
      lastName: invite.lastName,
      countryCode: agency?.country ?? null,
      phone: invite.phone,
      whatsapp: invite.phone,
      marketingOptIn: body.data.marketingOptIn,
      termsAcceptedAt: now,
      locale: body.data.locale,
    });
    await tx.insert(schema.account).values({
      id: uuidv7(),
      userId,
      accountId: userId,
      providerId: 'credential',
      password: passwordHash,
    });
    await tx.insert(schema.members).values({
      id: uuidv7(),
      agencyId: invite.agencyId,
      userId,
      isOwner: false,
      roleLabel: invite.roleLabel,
      permissions: invite.permissions,
    });
    await tx.update(inv).set({ acceptedAt: now }).where(eq(inv.id, invite.id));
    return { email: invite.email };
  });
  if ('error' in result) {
    return result.error === 'email_taken'
      ? fail(c, 409, 'email_taken', 'Cette adresse a déjà un compte Koeda.')
      : fail(c, 410, 'invalid_invitation', "Ce lien d'invitation n'est plus valable.");
  }

  // Ouvre la session comme une connexion normale (cookies posés par Better Auth).
  const signIn = await auth.api.signInEmail({
    body: { email: result.email, password: body.data.password },
    headers: c.req.raw.headers,
    asResponse: true,
  });
  const headers = new Headers({ 'content-type': 'application/json' });
  for (const cookie of signIn.headers.getSetCookie()) headers.append('set-cookie', cookie);
  return new Response(JSON.stringify({ status: 'ok' }), { status: 201, headers });
});
