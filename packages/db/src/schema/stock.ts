import { sql } from 'drizzle-orm';
import { bigint, boolean, check, date, index, integer, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { agencies, app } from './app.ts';
import { user } from './auth.ts';
import { drivers, partners } from './network.ts';
import { orders } from './orders.ts';

// Stock des partenaires (CDC § 8.8) : les quantités ne se saisissent jamais, elles sont la somme des mouvements.

const agencyId = () =>
  uuid('agency_id')
    .notNull()
    .references(() => agencies.id, { onDelete: 'cascade' });
const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();
const author = () => uuid('created_by').references(() => user.id, { onDelete: 'set null' });

export const products = app.table(
  'products',
  {
    id: uuid('id').primaryKey(),
    agencyId: agencyId(),
    partnerId: uuid('partner_id')
      .notNull()
      .references(() => partners.id),
    name: text('name').notNull(),
    variant: text('variant'),
    defaultPrice: bigint('default_price', { mode: 'number' }), // pré-remplit « montant à collecter » quand la quantité est 1
    alertThreshold: integer('alert_threshold').notNull().default(0),
    archived: boolean('archived').notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('products_partner_name').on(t.agencyId, t.partnerId, sql`lower(${t.name})`, sql`lower(coalesce(${t.variant}, ''))`),
    check('products_name', sql`char_length(${t.name}) between 1 and 120`),
    check('products_variant', sql`char_length(${t.variant}) <= 60`),
    check('products_price', sql`${t.defaultPrice} >= 0`),
    check('products_threshold', sql`${t.alertThreshold} between 0 and 100000`),
  ],
);

/** Bon de réception : le partenaire dépose de la marchandise ; les lignes sont les mouvements « receipt ». */
export const goodsReceipts = app.table(
  'goods_receipts',
  {
    id: uuid('id').primaryKey(),
    agencyId: agencyId(),
    partnerId: uuid('partner_id')
      .notNull()
      .references(() => partners.id),
    number: integer('number').notNull(),
    note: text('note'),
    clientRequestId: uuid('client_request_id').notNull(),
    createdBy: author(),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('goods_receipts_number').on(t.agencyId, t.number),
    uniqueIndex('goods_receipts_request').on(t.agencyId, t.clientRequestId),
    check('goods_receipts_note', sql`char_length(${t.note}) <= 300`),
  ],
);

/**
 * Mouvement de stock, en ajout seulement : effet sur l'étagère (`depot_delta`) et chez les livreurs (`driver_delta`).
 * receipt, out (lancement), delivered, returned (rendu au dépôt), customer_return, restitution, loss, adjustment, count (comptage sans écart).
 */
export const stockMovements = app.table(
  'stock_movements',
  {
    id: uuid('id').primaryKey(),
    agencyId: agencyId(),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id),
    kind: text('kind').notNull(),
    depotDelta: integer('depot_delta').notNull().default(0),
    driverDelta: integer('driver_delta').notNull().default(0),
    orderId: uuid('order_id').references(() => orders.id),
    driverId: uuid('driver_id').references(() => drivers.id),
    receiptId: uuid('receipt_id').references(() => goodsReceipts.id),
    reason: text('reason'),
    createdBy: author(),
    createdAt: createdAt(),
  },
  (t) => [
    index('stock_movements_product').on(t.agencyId, t.productId, t.createdAt),
    index('stock_movements_receipt').on(t.receiptId),
    check('stock_movements_kind', sql`${t.kind} in ('receipt', 'out', 'delivered', 'returned', 'customer_return', 'restitution', 'loss', 'adjustment', 'count')`),
    check('stock_movements_reason', sql`char_length(${t.reason}) <= 200`),
  ],
);

/** Tarifs de stockage d'un partenaire, en ajout seulement : chaque mois échu est compté avec le tarif alors en vigueur. */
export const storageFees = app.table(
  'storage_fees',
  {
    id: uuid('id').primaryKey(),
    agencyId: agencyId(),
    partnerId: uuid('partner_id')
      .notNull()
      .references(() => partners.id),
    monthlyFee: bigint('monthly_fee', { mode: 'number' }).notNull(), // 0 = fin du stockage facturé
    startsOn: date('starts_on').notNull(),
    createdBy: author(),
    createdAt: createdAt(),
  },
  (t) => [index('storage_fees_partner').on(t.agencyId, t.partnerId, t.startsOn), check('storage_fees_amount', sql`${t.monthlyFee} >= 0`)],
);
