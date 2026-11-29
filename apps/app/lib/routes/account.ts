import { checkPhone } from '@koeda/core';
import { schema } from '@koeda/db';
import { eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import { getDb } from '../db';
import { fail, sessionOf, type ApiEnv } from '../http';

const name = z.string().trim().min(1).max(80);
const profileBody = z.object({ firstName: name, lastName: name, phone: z.string().max(32) });

export const account = new Hono<ApiEnv>();

// A-48 : prénom, nom, téléphone. L'e-mail change par code (Better Auth), le mot de passe aussi.
account.put('/profile', async (c) => {
  const session = await sessionOf(c);
  if (!session) return fail(c, 401, 'unauthenticated', 'Connectez-vous.');
  const body = profileBody.safeParse(await c.req.json().catch(() => null));
  if (!body.success) return fail(c, 400, 'invalid_body', 'Champ invalide.', { field: String(body.error.issues[0]?.path[0] ?? 'form') });
  const country = session.user.countryCode;
  if (!country) return fail(c, 409, 'profile_incomplete', 'Complétez votre compte.');
  const phone = checkPhone(body.data.phone, country);
  if (!phone.ok) return fail(c, 400, 'invalid_body', 'Numéro invalide.', { field: 'phone', reason: phone.reason });
  await getDb()
    .db.update(schema.user)
    .set({
      firstName: body.data.firstName,
      lastName: body.data.lastName,
      name: `${body.data.firstName} ${body.data.lastName}`,
      phone: phone.e164,
      updatedAt: new Date(),
    })
    .where(eq(schema.user.id, session.user.id));
  return c.json({ status: 'ok' });
});
