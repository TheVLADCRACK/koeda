import { schema } from '@koeda/db';
import { eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import { inAgency } from '../membership';
import { fail, parseBody, requireMember, type ApiEnv } from '../http';

const hour = z.number().int().min(0).max(23);
const body = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  city: z.string().trim().min(1).max(80).optional(),
  orderPrefix: z
    .string()
    .trim()
    .regex(/^[A-Z0-9]{1,4}$/)
    .optional(),
  deliveryHourStart: hour.optional(),
  deliveryHourEnd: z.number().int().min(1).max(24).optional(),
  statementReminderHour: hour.optional(),
  waitAlertMinutes: z.number().int().min(1).max(240).optional(),
  orderSoundEnabled: z.boolean().optional(),
});

export const agency = new Hono<ApiEnv>();

// A-30 : réglages d'agence (nom, ville, journée, préfixe, son). Propriétaire uniquement.
agency.patch('/', async (c) => {
  const r = await requireMember(c);
  if ('error' in r) return r.error;
  if (!r.m.member.isOwner) return fail(c, 403, 'forbidden', 'Permission manquante.');
  const b = await parseBody(c, body);
  if ('error' in b) return b.error;
  if (b.data.deliveryHourStart !== undefined && b.data.deliveryHourEnd !== undefined && b.data.deliveryHourStart >= b.data.deliveryHourEnd) {
    return fail(c, 400, 'invalid_body', 'Plage d’heures invalide.', { field: 'deliveryHourEnd' });
  }
  await inAgency(r.m.agency.id, r.session.user.id, (tx) => tx.update(schema.agencies).set({ ...b.data, updatedAt: new Date() }).where(eq(schema.agencies.id, r.m.agency.id)));
  return c.json({ status: 'ok' });
});
