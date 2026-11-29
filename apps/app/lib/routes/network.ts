import { limitReached } from '../billing';
import { can, checkPhone, normalizePlace, parseAmount, uuidv7 } from '@koeda/core';
import { schema, type Tx } from '@koeda/db';
import { and, desc, eq, ne } from 'drizzle-orm';
import { Hono, type Context } from 'hono';
import { z } from 'zod';
import { getDb } from '../db';
import { logAfter } from '../activity';
import { fail, isUniqueViolation, parseBody, requirePermission, type ApiEnv } from '../http';
import { inAgency, type Membership } from '../membership';
import { ensureDefaultReasons } from '../reasons';
import { issueActivationCode } from '../driver-code';
import { currencyDecimals } from '../network-data';

export const network = new Hono<ApiEnv>();

const text = (max: number) => z.string().trim().min(1).max(max);
const run = <T>(m: Membership, userId: string, fn: (tx: Tx) => Promise<T>) => inAgency(m.agency.id, userId, fn);

type Phone = { ok: true; e164: string } | { ok: false; reason: string };
const phoneOf = (m: Membership, raw: string): Phone => checkPhone(raw, m.agency.countryCode);
const badPhone = (c: Context<ApiEnv>, field: string, reason: string) =>
  fail(c, 400, 'invalid_phone', 'Numéro invalide.', { field, reason });

// ——— Partenaires (A-19, A-20, A-41) ———

const payoutSchema = z.object({
  operatorCode: z.string().max(40).nullable(),
  operatorOther: z.string().trim().max(40).nullable(),
  number: z.string().max(32),
  holderName: text(80),
});

const partnerSchema = z.object({
  displayName: text(80),
  type: z.enum(['ecommerce', 'restaurant', 'shop', 'pharmacy', 'other']),
  phone: z.string().max(32),
  whatsappSameAsPhone: z.boolean(),
  whatsapp: z.string().max(32).optional(),
  payoutFrequency: z.enum(['daily', 'weekly']),
  notes: z.string().trim().max(1000).optional(),
  status: z.enum(['active', 'suspended', 'archived']).optional(),
  stockEnabled: z.boolean().optional(),
  storageFee: z.string().max(24).optional(), // frais de stockage mensuels ; vide ou 0 = aucun
  storageStartsOn: z.iso.date().optional(),
  payouts: z.array(payoutSchema).min(1).max(2),
});
type PartnerBody = z.infer<typeof partnerSchema>;

/** Valide téléphones et numéros de reversement ; l'opérateur doit appartenir au pays de l'agence. */
async function checkPartner(c: Context<ApiEnv>, m: Membership, b: PartnerBody) {
  const phone = phoneOf(m, b.phone);
  if (!phone.ok) return { error: badPhone(c, 'phone', phone.reason) } as const;
  const wa = b.whatsappSameAsPhone ? phone : phoneOf(m, b.whatsapp ?? '');
  if (!wa.ok) return { error: badPhone(c, 'whatsapp', wa.reason) } as const;
  const operators = await getDb()
    .db.select({ code: schema.mobileMoneyOperators.code })
    .from(schema.mobileMoneyOperators)
    .where(eq(schema.mobileMoneyOperators.countryCode, m.agency.countryCode));
  const payouts = [];
  for (const [i, p] of b.payouts.entries()) {
    const n = phoneOf(m, p.number);
    if (!n.ok) return { error: badPhone(c, `payouts.${i}.number`, n.reason) } as const;
    const known = operators.some((o) => o.code === p.operatorCode);
    // Pays couvert par KPay : opérateur de la liste ; sinon libellé libre.
    if (operators.length ? !known : !p.operatorOther) {
      return { error: fail(c, 400, 'invalid_body', 'Opérateur invalide.', { field: `payouts.${i}.operator` }) } as const;
    }
    payouts.push({
      operatorCode: operators.length ? p.operatorCode : null,
      operatorOther: operators.length ? null : p.operatorOther,
      number: n.e164,
      holderName: p.holderName,
      position: i + 1,
    });
  }
  // Frais de stockage : montant libre et date de début (CDC § 8.2.1) ; absent = inchangé.
  let storage: { fee: number; startsOn: string } | null | undefined;
  if (b.storageFee !== undefined) {
    const fee = b.storageFee.trim() ? parseAmount(b.storageFee, await currencyDecimals(m.agency.currencyCode)) : 0;
    if (fee === null || fee < 0) return { error: fail(c, 400, 'invalid_body', 'Montant invalide.', { field: 'storageFee' }) } as const;
    storage = { fee, startsOn: b.storageStartsOn ?? new Date().toISOString().slice(0, 10) };
  }
  return { phone: phone.e164, whatsapp: wa.e164, payouts, storage } as const;
}

async function savePayouts(tx: Tx, agencyId: string, partnerId: string, payouts: { operatorCode: string | null; operatorOther: string | null; number: string; holderName: string; position: number }[]) {
  await tx.delete(schema.partnerPayoutNumbers).where(eq(schema.partnerPayoutNumbers.partnerId, partnerId));
  await tx.insert(schema.partnerPayoutNumbers).values(payouts.map((p) => ({ id: uuidv7(), agencyId, partnerId, ...p })));
}

/** Nouveau tarif de stockage seulement s'il change (historique en ajout seulement). */
async function saveStorageFee(tx: Tx, m: Membership, userId: string, partnerId: string, storage: { fee: number; startsOn: string } | null | undefined) {
  if (storage === undefined || storage === null) return;
  const f = schema.storageFees;
  const [current] = await tx.select({ fee: f.monthlyFee, startsOn: f.startsOn }).from(f).where(eq(f.partnerId, partnerId)).orderBy(desc(f.startsOn), desc(f.createdAt)).limit(1);
  if (current ? current.fee === storage.fee && current.startsOn === storage.startsOn : storage.fee === 0) return;
  await tx.insert(f).values({ id: uuidv7(), agencyId: m.agency.id, partnerId, monthlyFee: storage.fee, startsOn: storage.startsOn, createdBy: userId });
}

const nameTaken = (c: Context<ApiEnv>) =>
  fail(c, 409, 'name_taken', 'Ce nom est déjà utilisé dans l’agence.', { field: 'displayName' });

network.post('/partners', async (c) => {
  const r = await requirePermission(c, 'partners.edit');
  if ('error' in r) return r.error;
  const b = await parseBody(c, partnerSchema);
  if ('error' in b) return b.error;
  const v = await checkPartner(c, r.m, b.data);
  if ('error' in v) return v.error;
  const id = uuidv7();
  try {
    await run(r.m, r.session.user.id, async (tx) => {
      await tx.insert(schema.partners).values({
        id,
        agencyId: r.m.agency.id,
        displayName: b.data.displayName,
        type: b.data.type,
        phone: v.phone,
        whatsapp: v.whatsapp,
        payoutFrequency: b.data.payoutFrequency,
        notes: b.data.notes || null,
        stockEnabled: b.data.stockEnabled ?? false,
      });
      await savePayouts(tx, r.m.agency.id, id, v.payouts);
      await saveStorageFee(tx, r.m, r.session.user.id, id, v.storage);
    });
  } catch (error) {
    if (isUniqueViolation(error)) return nameTaken(c);
    throw error;
  }
  await logAfter(r, 'partner.created', { partnerId: id, name: b.data.displayName });
  return c.json({ status: 'ok', id }, 201);
});

network.put('/partners/:id', async (c) => {
  const r = await requirePermission(c, 'partners.edit');
  if ('error' in r) return r.error;
  const b = await parseBody(c, partnerSchema);
  if ('error' in b) return b.error;
  const v = await checkPartner(c, r.m, b.data);
  if ('error' in v) return v.error;
  const id = c.req.param('id');
  const p = schema.partners;
  try {
    const found = await run(r.m, r.session.user.id, async (tx) => {
      const rows = await tx
        .update(p)
        .set({
          displayName: b.data.displayName,
          type: b.data.type,
          phone: v.phone,
          whatsapp: v.whatsapp,
          payoutFrequency: b.data.payoutFrequency,
          notes: b.data.notes || null,
          ...(b.data.stockEnabled !== undefined && { stockEnabled: b.data.stockEnabled }),
          ...(b.data.status && { status: b.data.status }),
          updatedAt: new Date(),
        })
        .where(and(eq(p.id, id), eq(p.agencyId, r.m.agency.id)))
        .returning({ id: p.id });
      if (rows.length) {
        await savePayouts(tx, r.m.agency.id, id, v.payouts);
        await saveStorageFee(tx, r.m, r.session.user.id, id, v.storage);
      }
      return rows.length > 0;
    });
    if (found) await logAfter(r, 'partner.updated', { partnerId: id, name: b.data.displayName, status: b.data.status ?? null });
    return found ? c.json({ status: 'ok' }) : fail(c, 404, 'not_found', 'Partenaire introuvable.');
  } catch (error) {
    if (isUniqueViolation(error)) return nameTaken(c);
    throw error;
  }
});

// ——— Livreurs (A-21, A-22) ———

const driverSchema = z.object({ name: text(80), phone: z.string().max(32) });

network.post('/drivers', async (c) => {
  const r = await requirePermission(c, 'drivers.edit');
  if ('error' in r) return r.error;
  const b = await parseBody(c, driverSchema);
  if ('error' in b) return b.error;
  const phone = phoneOf(r.m, b.data.phone);
  if (!phone.ok) return badPhone(c, 'phone', phone.reason);
  const id = uuidv7();
  // Le code s'affiche tout de suite si l'utilisateur a le droit de le générer (A-22).
  const withCode = can(r.actor, 'drivers.code');
  try {
    const code = await run(r.m, r.session.user.id, async (tx) => {
      if (await limitReached(tx, r.m.agency.id, 'drivers')) return 'limit' as const;
      await tx.insert(schema.drivers).values({ id, agencyId: r.m.agency.id, name: b.data.name, phone: phone.e164 });
      return withCode ? issueActivationCode(tx, r.m.agency.id, id, r.session.user.id) : null;
    });
    if (code === 'limit') return fail(c, 409, 'plan_limit', 'Limite de livreurs de votre formule atteinte.');
    await logAfter(r, 'driver.created', { driverId: id, name: b.data.name });
    return c.json({ status: 'ok', id, ...code }, 201);
  } catch (error) {
    if (isUniqueViolation(error)) return fail(c, 409, 'phone_taken', 'Un livreur a déjà ce numéro.', { field: 'phone' });
    throw error;
  }
});

/** Nouveau code (code expiré ou nouveau téléphone) : l'ancien appareil sera déconnecté à la première utilisation. */
network.post('/drivers/:id/code', async (c) => {
  const id = z.uuid().safeParse(c.req.param('id'));
  if (!id.success) return fail(c, 404, 'not_found', 'Livreur introuvable.');
  const r = await requirePermission(c, 'drivers.code');
  if ('error' in r) return r.error;
  const d = schema.drivers;
  const code = await run(r.m, r.session.user.id, async (tx) => {
    const [driver] = await tx.select({ status: d.status }).from(d).where(and(eq(d.id, id.data), eq(d.agencyId, r.m.agency.id))).for('update');
    if (!driver || driver.status === 'deleted') return 'not_found' as const;
    if (driver.status === 'suspended') return 'suspended' as const;
    return issueActivationCode(tx, r.m.agency.id, id.data, r.session.user.id);
  });
  if (code === 'not_found') return fail(c, 404, 'not_found', 'Livreur introuvable.');
  if (code === 'suspended') return fail(c, 409, 'suspended', 'Réactivez d’abord ce livreur.');
  await logAfter(r, 'driver.code', { driverId: id.data });
  return c.json({ status: 'ok', ...code });
});

network.patch('/drivers/:id', async (c) => {
  const b = await parseBody(c, driverSchema.partial().extend({ status: z.enum(['pending', 'suspended', 'deleted']).optional() }));
  if ('error' in b) return b.error;
  // Suspendre ou supprimer : permission dédiée ; modifier la fiche : « Créer et modifier ».
  const r = await requirePermission(c, b.data.status ? 'drivers.suspend' : 'drivers.edit');
  if ('error' in r) return r.error;
  let phone: string | undefined;
  if (b.data.phone !== undefined) {
    const p = phoneOf(r.m, b.data.phone);
    if (!p.ok) return badPhone(c, 'phone', p.reason);
    phone = p.e164;
  }
  const d = schema.drivers;
  try {
    const rows = await run(r.m, r.session.user.id, (tx) =>
      tx
        .update(d)
        .set({
          ...(b.data.name && { name: b.data.name }),
          ...(phone && { phone }),
          ...(b.data.status && { status: b.data.status }),
          updatedAt: new Date(),
        })
        // Un livreur supprimé reste dans l'historique et les statistiques, mais ne se modifie plus.
        .where(and(eq(d.id, c.req.param('id')), eq(d.agencyId, r.m.agency.id), ne(d.status, 'deleted')))
        .returning({ id: d.id }),
    );
    if (rows.length && b.data.status) await logAfter(r, `driver.${b.data.status}`, { driverId: c.req.param('id') });
    return rows.length ? c.json({ status: 'ok' }) : fail(c, 404, 'not_found', 'Livreur introuvable.');
  } catch (error) {
    if (isUniqueViolation(error)) return fail(c, 409, 'phone_taken', 'Un livreur a déjà ce numéro.', { field: 'phone' });
    throw error;
  }
});

// ——— Zones et tarifs (A-31) ———

const feeOf = (raw: string, decimals: number) => {
  const fee = parseAmount(raw, decimals);
  return fee !== null && fee >= 0 && fee <= 5_000_000 * 10 ** decimals ? fee : null;
};

async function decimalsOf(currency: string) {
  const [row] = await getDb()
    .db.select({ d: schema.currencies.decimals })
    .from(schema.currencies)
    .where(eq(schema.currencies.code, currency));
  return row?.d ?? 0;
}

const zoneSchema = z.object({ name: text(40), fee: z.string().max(20) });

network.post('/zones', async (c) => {
  const r = await requirePermission(c, 'settings.zones');
  if ('error' in r) return r.error;
  const b = await parseBody(c, zoneSchema);
  if ('error' in b) return b.error;
  const fee = feeOf(b.data.fee, await decimalsOf(r.m.agency.currencyCode));
  if (fee === null) return fail(c, 400, 'invalid_body', 'Tarif invalide.', { field: 'fee' });
  try {
    await run(r.m, r.session.user.id, (tx) =>
      tx.insert(schema.zones).values({ id: uuidv7(), agencyId: r.m.agency.id, name: b.data.name, fee }),
    );
  } catch (error) {
    if (isUniqueViolation(error)) return fail(c, 409, 'name_taken', 'Une zone porte déjà ce nom.', { field: 'name' });
    throw error;
  }
  return c.json({ status: 'ok' }, 201);
});

network.patch('/zones/:id', async (c) => {
  const r = await requirePermission(c, 'settings.zones');
  if ('error' in r) return r.error;
  const b = await parseBody(c, zoneSchema.partial());
  if ('error' in b) return b.error;
  const fee = b.data.fee === undefined ? undefined : feeOf(b.data.fee, await decimalsOf(r.m.agency.currencyCode));
  if (fee === null) return fail(c, 400, 'invalid_body', 'Tarif invalide.', { field: 'fee' });
  const z_ = schema.zones;
  try {
    const rows = await run(r.m, r.session.user.id, (tx) =>
      tx
        .update(z_)
        .set({ ...(b.data.name && { name: b.data.name }), ...(fee !== undefined && { fee }), updatedAt: new Date() })
        .where(and(eq(z_.id, c.req.param('id')), eq(z_.agencyId, r.m.agency.id)))
        .returning({ id: z_.id }),
    );
    return rows.length ? c.json({ status: 'ok' }) : fail(c, 404, 'not_found', 'Zone introuvable.');
  } catch (error) {
    if (isUniqueViolation(error)) return fail(c, 409, 'name_taken', 'Une zone porte déjà ce nom.', { field: 'name' });
    throw error;
  }
});

network.delete('/zones/:id', async (c) => {
  const r = await requirePermission(c, 'settings.zones');
  if ('error' in r) return r.error;
  const z_ = schema.zones;
  const rows = await run(r.m, r.session.user.id, (tx) =>
    tx.delete(z_).where(and(eq(z_.id, c.req.param('id')), eq(z_.agencyId, r.m.agency.id))).returning({ id: z_.id }),
  );
  return rows.length ? c.json({ status: 'ok' }) : fail(c, 404, 'not_found', 'Zone introuvable.');
});

network.post('/zones/:id/places', async (c) => {
  const r = await requirePermission(c, 'settings.zones');
  if ('error' in r) return r.error;
  const b = await parseBody(c, z.object({ place: text(80) }));
  if ('error' in b) return b.error;
  const normalized = normalizePlace(b.data.place);
  if (normalized.length < 2) return fail(c, 400, 'invalid_body', 'Quartier invalide.', { field: 'place' });
  const zoneId = c.req.param('id');
  const result = await run(r.m, r.session.user.id, async (tx) => {
    const [zone] = await tx
      .select({ id: schema.zones.id })
      .from(schema.zones)
      .where(and(eq(schema.zones.id, zoneId), eq(schema.zones.agencyId, r.m.agency.id)));
    if (!zone) return 'not_found' as const;
    const [taken] = await tx
      .select({ zone: schema.zones.name })
      .from(schema.zonePlaces)
      .innerJoin(schema.zones, eq(schema.zones.id, schema.zonePlaces.zoneId))
      .where(and(eq(schema.zonePlaces.agencyId, r.m.agency.id), eq(schema.zonePlaces.normalized, normalized)));
    if (taken) return { taken: taken.zone };
    await tx.insert(schema.zonePlaces).values({ id: uuidv7(), agencyId: r.m.agency.id, zoneId, place: b.data.place, normalized });
    return 'ok' as const;
  });
  if (result === 'not_found') return fail(c, 404, 'not_found', 'Zone introuvable.');
  if (typeof result === 'object') return fail(c, 409, 'place_taken', 'Ce quartier est déjà dans une zone.', { zone: result.taken });
  return c.json({ status: 'ok' }, 201);
});

network.delete('/zone-places/:id', async (c) => {
  const r = await requirePermission(c, 'settings.zones');
  if ('error' in r) return r.error;
  const zp = schema.zonePlaces;
  const rows = await run(r.m, r.session.user.id, (tx) =>
    tx.delete(zp).where(and(eq(zp.id, c.req.param('id')), eq(zp.agencyId, r.m.agency.id))).returning({ id: zp.id }),
  );
  return rows.length ? c.json({ status: 'ok' }) : fail(c, 404, 'not_found', 'Quartier introuvable.');
});

// ——— Motifs (A-32) : ajouter, renommer, masquer ; jamais supprimer ———

network.post('/reasons', async (c) => {
  const r = await requirePermission(c, 'settings.reasons');
  if ('error' in r) return r.error;
  const b = await parseBody(c, z.object({ kind: z.enum(['cancel', 'failure']), label: text(60) }));
  if ('error' in b) return b.error;
  await run(r.m, r.session.user.id, async (tx) => {
    await ensureDefaultReasons(tx, r.m.agency.id);
    await tx.insert(schema.reasons).values({ id: uuidv7(), agencyId: r.m.agency.id, kind: b.data.kind, label: b.data.label, position: 100 });
  });
  return c.json({ status: 'ok' }, 201);
});

network.patch('/reasons/:id', async (c) => {
  const r = await requirePermission(c, 'settings.reasons');
  if ('error' in r) return r.error;
  const b = await parseBody(c, z.object({ label: text(60).optional(), hidden: z.boolean().optional() }));
  if ('error' in b) return b.error;
  const rs = schema.reasons;
  const rows = await run(r.m, r.session.user.id, (tx) =>
    tx
      .update(rs)
      .set({ ...(b.data.label && { label: b.data.label }), ...(b.data.hidden !== undefined && { hidden: b.data.hidden }) })
      .where(and(eq(rs.id, c.req.param('id')), eq(rs.agencyId, r.m.agency.id)))
      .returning({ id: rs.id }),
  );
  return rows.length ? c.json({ status: 'ok' }) : fail(c, 404, 'not_found', 'Motif introuvable.');
});
