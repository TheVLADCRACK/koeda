import { checkPhone, uuidv7 } from '@koeda/core';
import { schema } from '@koeda/db';
import { and, eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import { fail, isUniqueViolation, parseBody, requirePermission, type ApiEnv } from '../http';
import { inAgency } from '../membership';

/** Liste noire (CDC § 8.3.1) : signaler et retirer exigent « Modifier une commande ». */
export const customers = new Hono<ApiEnv>();

const flagSchema = z.object({ phone: z.string().max(32), reason: z.string().trim().min(3).max(200) });

customers.post('/', async (c) => {
  const b = await parseBody(c, flagSchema);
  if ('error' in b) return b.error;
  const r = await requirePermission(c, 'orders.edit');
  if ('error' in r) return r.error;
  const phone = checkPhone(b.data.phone, r.m.agency.countryCode);
  if (!phone.ok) return fail(c, 400, 'invalid_phone', 'Numéro invalide.', { field: 'phone', reason: phone.reason });
  const agencyId = r.m.agency.id;
  try {
    await inAgency(agencyId, r.session.user.id, (tx) =>
      tx.insert(schema.customerFlags).values({ id: uuidv7(), agencyId, phone: phone.e164, reason: b.data.reason, createdBy: r.session.user.id }),
    );
  } catch (error) {
    if (isUniqueViolation(error)) return fail(c, 409, 'already_flagged', 'Ce client est déjà signalé.');
    throw error;
  }
  return c.json({ status: 'ok' }, 201);
});

customers.delete('/:id', async (c) => {
  const id = z.uuid().safeParse(c.req.param('id'));
  if (!id.success) return fail(c, 404, 'not_found', 'Client introuvable.');
  const r = await requirePermission(c, 'orders.edit');
  if ('error' in r) return r.error;
  const f = schema.customerFlags;
  const gone = await inAgency(r.m.agency.id, r.session.user.id, (tx) => tx.delete(f).where(and(eq(f.id, id.data), eq(f.agencyId, r.m.agency.id))).returning({ id: f.id }));
  if (!gone.length) return fail(c, 404, 'not_found', 'Client introuvable.');
  return c.json({ status: 'ok' });
});
