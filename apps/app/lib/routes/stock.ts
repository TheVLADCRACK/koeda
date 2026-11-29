import { movementDeltas, parseAmount, uuidv7 } from '@koeda/core';
import { schema, type Tx } from '@koeda/db';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import { fail, isUniqueViolation, parseBody, requirePermission, type ApiEnv } from '../http';
import { inAgency } from '../membership';
import { currencyDecimals } from '../network-data';
import { notifyAgency } from '../realtime';
import { productLevels } from '../stock-data';

/** Stock des partenaires (CDC § 8.8) : les quantités ne changent que par des mouvements, en ajout seulement. */
export const stock = new Hono<ApiEnv>();

const productFields = z.object({
  name: z.string().trim().min(1).max(120),
  variant: z.string().trim().max(60).optional(),
  defaultPrice: z.string().max(24).optional(),
  alertThreshold: z.number().int().min(0).max(100000).optional(),
});

async function stockPartner(tx: Tx, agencyId: string, partnerId: string) {
  const [p] = await tx.select({ id: schema.partners.id }).from(schema.partners).where(and(eq(schema.partners.id, partnerId), eq(schema.partners.agencyId, agencyId), eq(schema.partners.stockEnabled, true)));
  return !!p;
}

const price = async (currency: string, v?: string) => (v?.trim() ? parseAmount(v, await currencyDecimals(currency)) : null);

stock.patch('/products/:id', async (c) => {
  const id = z.uuid().safeParse(c.req.param('id'));
  const b = await parseBody(c, productFields.partial().extend({ archived: z.boolean().optional() }));
  if ('error' in b) return b.error;
  if (!id.success) return fail(c, 404, 'not_found', 'Produit introuvable.');
  const r = await requirePermission(c, 'stock.adjust');
  if ('error' in r) return r.error;
  const defaultPrice = b.data.defaultPrice === undefined ? undefined : await price(r.m.agency.currencyCode, b.data.defaultPrice);
  const p = schema.products;
  try {
    const rows = await inAgency(r.m.agency.id, r.session.user.id, (tx) =>
      tx
        .update(p)
        .set({
          ...(b.data.name && { name: b.data.name }),
          ...(b.data.variant !== undefined && { variant: b.data.variant || null }),
          ...(defaultPrice !== undefined && { defaultPrice }),
          ...(b.data.alertThreshold !== undefined && { alertThreshold: b.data.alertThreshold }),
          ...(b.data.archived !== undefined && { archived: b.data.archived }),
        })
        .where(and(eq(p.id, id.data), eq(p.agencyId, r.m.agency.id)))
        .returning({ id: p.id }),
    );
    return rows.length ? c.json({ status: 'ok' }) : fail(c, 404, 'not_found', 'Produit introuvable.');
  } catch (error) {
    if (isUniqueViolation(error)) return fail(c, 409, 'name_taken', 'Ce produit existe déjà chez ce partenaire.', { field: 'name' });
    throw error;
  }
});

const receiptSchema = z.object({
  partnerId: z.uuid(),
  lines: z
    .array(z.object({ productId: z.uuid().optional(), product: productFields.optional(), quantity: z.number().int().min(1).max(100000) }))
    .min(1)
    .max(50),
  note: z.string().trim().max(300).optional(),
  clientRequestId: z.uuid(),
});

/** Bon de réception (A-28) : le partenaire dépose de la marchandise ; un produit nouveau s'ajoute au catalogue au passage. */
stock.post('/receipts', async (c) => {
  const b = await parseBody(c, receiptSchema);
  if ('error' in b) return b.error;
  const r = await requirePermission(c, 'stock.receive');
  if ('error' in r) return r.error;
  const d = b.data;
  if (d.lines.some((l) => !l.productId && !l.product)) return fail(c, 400, 'invalid_body', 'Produit manquant.', { field: 'lines' });
  const agencyId = r.m.agency.id;
  const userId = r.session.user.id;
  const { goodsReceipts: gr, products: p, stockMovements: mv, moneyCounters: mc } = schema;
  const save = () =>
    inAgency(agencyId, userId, async (tx) => {
      const [replay] = await tx.select({ id: gr.id, number: gr.number }).from(gr).where(and(eq(gr.agencyId, agencyId), eq(gr.clientRequestId, d.clientRequestId)));
      if (replay) return replay;
      if (!(await stockPartner(tx, agencyId, d.partnerId))) return 'partner' as const;
      const known = d.lines.map((l) => l.productId).filter((x): x is string => !!x);
      if (known.length) {
        const found = await tx.select({ id: p.id }).from(p).where(and(eq(p.agencyId, agencyId), eq(p.partnerId, d.partnerId), inArray(p.id, known)));
        if (found.length !== new Set(known).size) return 'product' as const;
      }
      const [counter] = await tx
        .insert(mc)
        .values({ agencyId, goodsReceipt: 1 })
        .onConflictDoUpdate({ target: mc.agencyId, set: { goodsReceipt: sql`${mc.goodsReceipt} + 1` } })
        .returning({ n: mc.goodsReceipt });
      const id = uuidv7();
      await tx.insert(gr).values({ id, agencyId, partnerId: d.partnerId, number: counter!.n, note: d.note || null, clientRequestId: d.clientRequestId, createdBy: userId });
      for (const line of d.lines) {
        let productId = line.productId;
        if (!productId) {
          productId = uuidv7();
          await tx.insert(p).values({
            id: productId,
            agencyId,
            partnerId: d.partnerId,
            name: line.product!.name,
            variant: line.product!.variant || null,
            defaultPrice: await price(r.m.agency.currencyCode, line.product!.defaultPrice),
            alertThreshold: line.product!.alertThreshold ?? 0,
          });
        }
        await tx.insert(mv).values({ id: uuidv7(), agencyId, productId, kind: 'receipt', depotDelta: line.quantity, driverDelta: 0, receiptId: id, createdBy: userId });
      }
      await notifyAgency(tx, agencyId, { kind: 'money', event: 'stock', actor: userId });
      return { id, number: counter!.n };
    });
  try {
    const result = await save().catch((error: unknown) => (isUniqueViolation(error) && /goods_receipts_request/.test(String((error as { cause?: { constraint?: string } }).cause?.constraint)) ? save() : Promise.reject(error)));
    if (result === 'partner') return fail(c, 400, 'invalid_body', 'Partenaire sans gestion de stock.', { field: 'partnerId' });
    if (result === 'product') return fail(c, 400, 'invalid_body', 'Produit introuvable.', { field: 'lines' });
    return c.json({ status: 'ok', ...result }, 201);
  } catch (error) {
    // Seul le nom de produit en double relève de l'utilisateur ; tout autre doublon est une vraie erreur serveur.
    if (isUniqueViolation(error) && /products_partner_name/.test(String((error as { cause?: { constraint?: string } }).cause?.constraint))) {
      return fail(c, 409, 'name_taken', 'Ce produit existe déjà chez ce partenaire : choisissez-le dans la liste.', { field: 'lines' });
    }
    throw error;
  }
});

const movementSchema = z.object({
  productId: z.uuid(),
  kind: z.enum(['restitution', 'loss']),
  quantity: z.number().int().min(1).max(100000),
  reason: z.string().trim().min(3).max(200),
});

/** Restitution au partenaire ou perte/casse constatée (avec motif). */
stock.post('/movements', async (c) => {
  const b = await parseBody(c, movementSchema);
  if ('error' in b) return b.error;
  const r = await requirePermission(c, 'stock.adjust');
  if ('error' in r) return r.error;
  const d = b.data;
  const agencyId = r.m.agency.id;
  const ok = await inAgency(agencyId, r.session.user.id, async (tx) => {
    const [level] = await productLevels(tx, agencyId).then((l) => l.filter((x) => x.id === d.productId));
    if (!level) return 'not_found' as const;
    if (d.quantity > level.depot) return 'stock' as const; // on ne restitue ni ne perd plus que ce qui est sur l'étagère
    const delta = movementDeltas(d.kind, d.quantity);
    await tx.insert(schema.stockMovements).values({ id: uuidv7(), agencyId, productId: d.productId, kind: d.kind, depotDelta: delta.depot, driverDelta: delta.driver, reason: d.reason, createdBy: r.session.user.id });
    await notifyAgency(tx, agencyId, { kind: 'money', event: 'stock', actor: r.session.user.id });
    return 'ok' as const;
  });
  if (ok === 'not_found') return fail(c, 404, 'not_found', 'Produit introuvable.');
  if (ok === 'stock') return fail(c, 409, 'stock', 'Quantité supérieure au stock en dépôt.', { field: 'quantity' });
  return c.json({ status: 'ok' }, 201);
});

const inventorySchema = z.object({
  counts: z
    .array(z.object({ productId: z.uuid(), expected: z.number().int(), counted: z.number().int().min(0).max(1_000_000), reason: z.string().trim().max(200).optional() }))
    .min(1)
    .max(200),
});

/**
 * Inventaire (A-29) : l'écart (compté − attendu) devient un mouvement d'ajustement, avec un motif obligatoire ;
 * sans écart, un mouvement « count » note que le produit a été recompté. Refusé si le stock a bougé entre-temps.
 */
stock.post('/inventory', async (c) => {
  const b = await parseBody(c, inventorySchema);
  if ('error' in b) return b.error;
  const r = await requirePermission(c, 'stock.adjust');
  if ('error' in r) return r.error;
  const missing = b.data.counts.findIndex((x) => x.counted !== x.expected && (x.reason ?? '').length < 3);
  if (missing >= 0) return fail(c, 400, 'invalid_body', 'Motif obligatoire pour un écart.', { field: `counts.${missing}.reason` });
  const agencyId = r.m.agency.id;
  const result = await inAgency(agencyId, r.session.user.id, async (tx) => {
    const ids = b.data.counts.map((x) => x.productId);
    await tx.select({ id: schema.products.id }).from(schema.products).where(and(eq(schema.products.agencyId, agencyId), inArray(schema.products.id, ids))).for('update');
    const levels = (await productLevels(tx, agencyId)).filter((x) => ids.includes(x.id));
    const moved = b.data.counts.findIndex((x) => levels.find((l) => l.id === x.productId)?.depot !== x.expected);
    if (moved >= 0) return { moved };
    await tx.insert(schema.stockMovements).values(
      b.data.counts.map((x) => ({
        id: uuidv7(),
        agencyId,
        productId: x.productId,
        kind: x.counted === x.expected ? 'count' : 'adjustment',
        depotDelta: x.counted - x.expected,
        driverDelta: 0,
        reason: x.counted === x.expected ? null : x.reason!,
        createdBy: r.session.user.id,
      })),
    );
    await notifyAgency(tx, agencyId, { kind: 'money', event: 'stock', actor: r.session.user.id });
    return { ok: true };
  });
  if ('moved' in result) return fail(c, 409, 'stock_moved', 'Le stock a bougé pendant le comptage : rechargez la liste.', { field: `counts.${result.moved}` });
  return c.json({ status: 'ok' });
});
