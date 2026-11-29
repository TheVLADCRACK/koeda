import { parseAmount, uuidv7 } from '@koeda/core';
import { schema, type Tx } from '@koeda/db';
import { and, eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import { logActivity } from '../activity';
import { fail, isUniqueViolation, parseBody, requirePermission, type ApiEnv } from '../http';
import { loadBonuses, loadHr } from '../hr-data';
import { inAgency, type Membership } from '../membership';
import { currencyDecimals } from '../network-data';

/** RH et paie simple (CDC § 8.20) : droit « Salaires, primes et paie » (propriétaire par défaut). */
export const hr = new Hono<ApiEnv>();

const person = z
  .object({ memberId: z.uuid().nullable().optional(), driverId: z.uuid().nullable().optional() })
  .refine((p) => !!p.memberId !== !!p.driverId, { message: 'Une personne', path: ['memberId'] });

/** La personne appartient-elle à l'agence ? */
async function ownsPerson(tx: Tx, m: Membership, p: { memberId?: string | null; driverId?: string | null }) {
  const t = p.memberId ? schema.members : schema.drivers;
  const [row] = await tx.select({ id: t.id }).from(t).where(and(eq(t.id, (p.memberId ?? p.driverId)!), eq(t.agencyId, m.agency.id)));
  return !!row;
}
const money = async (m: Membership, v: string) => parseAmount(v, await currencyDecimals(m.agency.currencyCode));

hr.put('/files', async (c) => {
  const b = await parseBody(c, person.and(z.object({ salary: z.string().max(24), hiredOn: z.iso.date().nullable(), notes: z.string().trim().max(1000) })));
  if ('error' in b) return b.error;
  const r = await requirePermission(c, 'settings.hr');
  if ('error' in r) return r.error;
  const salary = b.data.salary.trim() ? await money(r.m, b.data.salary) : null;
  if (b.data.salary.trim() && (salary === null || salary < 0)) return fail(c, 400, 'invalid_body', 'Salaire invalide.', { field: 'salary' });
  const f = schema.employeeFiles;
  const key = { memberId: b.data.memberId ?? null, driverId: b.data.driverId ?? null };
  const ok = await inAgency(r.m.agency.id, r.session.user.id, async (tx) => {
    if (!(await ownsPerson(tx, r.m, key))) return false;
    const values = { salary, hiredOn: b.data.hiredOn, notes: b.data.notes || null, updatedAt: new Date() };
    await tx
      .insert(f)
      .values({ id: uuidv7(), agencyId: r.m.agency.id, ...key, ...values })
      .onConflictDoUpdate({ target: key.memberId ? f.memberId : f.driverId, set: values });
    await logActivity(tx, r.m.agency.id, r.session.user.id, 'hr.file', { ...key, salary });
    return true;
  });
  return ok ? c.json({ status: 'ok' }) : fail(c, 404, 'not_found', 'Personne introuvable.');
});

hr.post('/bonuses', async (c) => {
  const b = await parseBody(
    c,
    person.and(z.object({ amount: z.string().max(24).optional(), reason: z.string().trim().min(3).max(200), on: z.iso.date(), reverses: z.uuid().optional(), clientRequestId: z.uuid() })),
  );
  if ('error' in b) return b.error;
  const r = await requirePermission(c, 'settings.hr');
  if ('error' in r) return r.error;
  const d = b.data;
  const key = { memberId: d.memberId ?? null, driverId: d.driverId ?? null };
  const amount = d.reverses ? null : await money(r.m, d.amount ?? '');
  if (!d.reverses && (amount === null || amount <= 0)) return fail(c, 400, 'invalid_body', 'Montant invalide.', { field: 'amount' });
  const bo = schema.bonuses;
  const save = () =>
    inAgency(r.m.agency.id, r.session.user.id, async (tx) => {
      const [replay] = await tx.select({ id: bo.id }).from(bo).where(and(eq(bo.agencyId, r.m.agency.id), eq(bo.clientRequestId, d.clientRequestId)));
      if (replay) return 'ok' as const;
      if (!(await ownsPerson(tx, r.m, key))) return 'not_found' as const;
      let value = amount!;
      if (d.reverses) {
        const [orig] = await tx.select({ amount: bo.amount }).from(bo).where(and(eq(bo.id, d.reverses), eq(bo.agencyId, r.m.agency.id)));
        const [already] = await tx.select({ id: bo.id }).from(bo).where(and(eq(bo.agencyId, r.m.agency.id), eq(bo.reverses, d.reverses)));
        if (!orig || orig.amount <= 0 || already) return 'not_found' as const;
        value = -orig.amount;
      }
      await tx.insert(bo).values({ id: uuidv7(), agencyId: r.m.agency.id, ...key, amount: value, reason: d.reason, on: d.on, reverses: d.reverses ?? null, clientRequestId: d.clientRequestId, createdBy: r.session.user.id });
      return 'ok' as const;
    });
  const res = await save().catch((error: unknown) => (isUniqueViolation(error) ? save() : Promise.reject(error)));
  return res === 'ok' ? c.json({ status: 'ok' }, 201) : fail(c, 404, 'not_found', 'Personne ou prime introuvable.');
});

/** Paie marquée « payée » : le net est recalculé côté serveur et figé. */
hr.post('/payroll/paid', async (c) => {
  const b = await parseBody(c, person.and(z.object({ month: z.string().regex(/^\d{4}-\d{2}$/) })));
  if ('error' in b) return b.error;
  const r = await requirePermission(c, 'settings.hr');
  if ('error' in r) return r.error;
  const data = await loadHr(r.m, r.session.user.id, b.data.month);
  const row = data.rows.find((x) => (b.data.memberId ? x.memberId === b.data.memberId : x.driverId === b.data.driverId));
  if (!row || data.month !== b.data.month) return fail(c, 404, 'not_found', 'Personne introuvable.');
  try {
    await inAgency(r.m.agency.id, r.session.user.id, async (tx) => {
      await tx.insert(schema.payrollPayments).values({ id: uuidv7(), agencyId: r.m.agency.id, memberId: row.memberId, driverId: row.driverId, month: `${data.month}-01`, net: row.net, createdBy: r.session.user.id });
      await logActivity(tx, r.m.agency.id, r.session.user.id, 'hr.paid', { name: row.name, month: data.month, net: row.net });
    });
  } catch (error) {
    if (!isUniqueViolation(error)) throw error; // déjà marquée payée : rien à refaire
  }
  return c.json({ status: 'ok' });
});

/** Commission fixe par livraison réussie (désactivée par défaut) ; vide = désactivée. */
hr.put('/commission', async (c) => {
  const b = await parseBody(c, z.object({ amount: z.string().max(24) }));
  if ('error' in b) return b.error;
  const r = await requirePermission(c, 'settings.hr');
  if ('error' in r) return r.error;
  const amount = b.data.amount.trim() ? await money(r.m, b.data.amount) : null;
  if (b.data.amount.trim() && (amount === null || amount < 0)) return fail(c, 400, 'invalid_body', 'Montant invalide.', { field: 'amount' });
  await inAgency(r.m.agency.id, r.session.user.id, async (tx) => {
    await tx.update(schema.agencies).set({ driverCommission: amount || null, updatedAt: new Date() }).where(eq(schema.agencies.id, r.m.agency.id));
    await logActivity(tx, r.m.agency.id, r.session.user.id, 'hr.commission', { amount: amount || null });
  });
  return c.json({ status: 'ok' });
});

/** Primes d'une personne (fiche employé, A-45). */
hr.get('/bonuses', async (c) => {
  const q = person.safeParse({ memberId: c.req.query('memberId') || null, driverId: c.req.query('driverId') || null });
  if (!q.success) return fail(c, 400, 'invalid_body', 'Personne invalide.');
  const r = await requirePermission(c, 'settings.hr');
  if ('error' in r) return r.error;
  return c.json({ bonuses: await loadBonuses(r.m, r.session.user.id, { memberId: q.data.memberId ?? null, driverId: q.data.driverId ?? null }) });
});
