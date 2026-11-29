import { sql } from 'drizzle-orm';
import { bigint, check, index, integer, smallint, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { agencies, app } from './app.ts';
import { user } from './auth.ts';
import { drivers, partners, reasons } from './network.ts';
import { products } from './stock.ts';

const agencyId = () =>
  uuid('agency_id')
    .notNull()
    .references(() => agencies.id, { onDelete: 'cascade' });

// Commande (CDC § 8.3, docs/DATABASE.md § 3.5). Jamais supprimée : on l'annule.
// « À affecter » / « Prête à lancer » se déduisent du livreur (pas de colonne pending_stage).
export const orders = app.table(
  'orders',
  {
    id: uuid('id').primaryKey(),
    agencyId: agencyId(),
    number: integer('number').notNull(), // séquence par agence, affichée avec le préfixe : AWA-00001
    partnerId: uuid('partner_id')
      .notNull()
      .references(() => partners.id),
    type: text('type').notNull().default('delivery'),
    status: text('status').notNull().default('pending'),
    driverId: uuid('driver_id').references(() => drivers.id),
    amountToCollect: bigint('amount_to_collect', { mode: 'number' }).notNull(),
    fee: bigint('fee', { mode: 'number' }).notNull(),
    shipmentCost: bigint('shipment_cost', { mode: 'number' }), // part payée à l'agence de voyage (expédition)
    deliveryHour: smallint('delivery_hour'),
    place: text('place').notNull(),
    customerPhone: text('customer_phone').notNull(),
    note: text('note'),
    rescheduledText: text('rescheduled_text'),
    origin: text('origin').notNull(),
    clientRequestId: uuid('client_request_id').notNull(), // idempotence : un double envoi ne crée pas deux commandes
    createdBy: uuid('created_by').references(() => user.id, { onDelete: 'set null' }),
    launchedAt: timestamp('launched_at', { withTimezone: true }),
    closedAt: timestamp('closed_at', { withTimezone: true }),
    piiPurgedAt: timestamp('pii_purged_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('orders_agency_number').on(t.agencyId, t.number),
    uniqueIndex('orders_agency_request').on(t.agencyId, t.clientRequestId),
    index('orders_agency_status').on(t.agencyId, t.status, t.createdAt),
    index('orders_agency_closed').on(t.agencyId, t.closedAt), // archives et « Terminées aujourd'hui »
    index('orders_agency_driver').on(t.agencyId, t.driverId, t.status), // caisse des livreurs
    index('orders_agency_phone').on(t.agencyId, t.customerPhone),
    check('orders_type', sql`${t.type} in ('delivery', 'shipment', 'return')`),
    check('orders_status', sql`${t.status} in ('pending', 'in_progress', 'delivered', 'failed', 'cancelled')`),
    check('orders_origin', sql`${t.origin} in ('paste', 'form', 'partner', 'import')`),
    check('orders_amounts', sql`${t.amountToCollect} >= 0 and ${t.fee} >= 0 and coalesce(${t.shipmentCost}, 0) >= 0`),
    check('orders_shipment_collect', sql`${t.type} <> 'shipment' or ${t.amountToCollect} = 0`),
    check('orders_hour', sql`${t.deliveryHour} between 0 and 23`),
    check('orders_place', sql`char_length(${t.place}) between 1 and 120`),
    check('orders_phone', sql`${t.customerPhone} ~ '^\\+[1-9][0-9]{6,14}$'`),
    check('orders_note', sql`char_length(${t.note}) <= 500`),
  ],
);

export const orderItems = app.table(
  'order_items',
  {
    id: uuid('id').primaryKey(),
    agencyId: agencyId(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    label: text('label').notNull(), // libellé affiché ; pour un partenaire avec stock, nom du produit du catalogue
    productId: uuid('product_id').references(() => products.id), // produit du catalogue (lot 6), partenaires avec stock
    quantity: integer('quantity').notNull(),
    position: smallint('position').notNull(),
  },
  (t) => [
    index('order_items_order').on(t.orderId),
    check('order_items_quantity', sql`${t.quantity} between 1 and 999`),
    check('order_items_label', sql`char_length(${t.label}) between 1 and 120`),
  ],
);

// Historique des statuts, en ajout seulement (droits + déclencheur de refus, docs/DATABASE.md § 1).
export const orderEvents = app.table(
  'order_events',
  {
    id: uuid('id').primaryKey(),
    agencyId: agencyId(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    kind: text('kind').notNull(), // created, launched, assigned, delivered, failed, cancelled, edited…
    fromStatus: text('from_status'),
    toStatus: text('to_status'),
    actorType: text('actor_type').notNull(),
    actorId: uuid('actor_id'),
    reasonId: uuid('reason_id').references(() => reasons.id),
    text: text('text'),
    occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('order_events_order').on(t.orderId, t.occurredAt),
    check('order_events_actor', sql`${t.actorType} in ('member', 'driver', 'partner', 'system')`),
  ],
);

// Compteur des numéros de commande : une ligne par agence, incrémentée dans la transaction de création.
export const orderCounters = app.table('order_counters', {
  agencyId: uuid('agency_id')
    .primaryKey()
    .references(() => agencies.id, { onDelete: 'cascade' }),
  last: integer('last').notNull(),
});

// Liste noire (CDC § 8.3.1) : un numéro signalé par agence ; la ligne est supprimée quand on retire le client.
// shortcut: le téléphone sert de clé ; une table `customers` viendra si une fiche client devient utile.
export const customerFlags = app.table(
  'customer_flags',
  {
    id: uuid('id').primaryKey(),
    agencyId: agencyId(),
    phone: text('phone').notNull(), // E.164
    reason: text('reason').notNull(),
    createdBy: uuid('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('customer_flags_agency_phone').on(t.agencyId, t.phone),
    check('customer_flags_phone', sql`${t.phone} ~ '^\\+[1-9][0-9]{6,14}$'`),
    check('customer_flags_reason', sql`char_length(${t.reason}) between 3 and 200`),
  ],
);

// Rappels (CDC § 8.3.8) : propres à chaque utilisateur ; l'alerte est programmée dans le navigateur.
export const reminders = app.table(
  'reminders',
  {
    id: uuid('id').primaryKey(),
    agencyId: agencyId(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    dueAt: timestamp('due_at', { withTimezone: true }).notNull(),
    doneAt: timestamp('done_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('reminders_user_due').on(t.userId, t.dueAt).where(sql`${t.doneAt} is null`)],
);
