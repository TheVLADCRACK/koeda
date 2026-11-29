import { sql } from 'drizzle-orm';
import { bigint, check, date, index, integer, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { agencies, app } from './app.ts';
import { user } from './auth.ts';
import { drivers, partners } from './network.ts';
import { orders } from './orders.ts';

// Argent (CDC § 8.6, 8.7, 9 ; décision du 21/11) : collecté et frais se calculent depuis les commandes terminées ;
// seuls les mouvements d'argent sont enregistrés ici, en ajout seulement. Une erreur se corrige par une écriture inverse.

const agencyId = () =>
  uuid('agency_id')
    .notNull()
    .references(() => agencies.id, { onDelete: 'cascade' });
const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();
const author = (name = 'created_by') => uuid(name).references(() => user.id, { onDelete: 'set null' });

/** Versement d'un livreur à la caisse ; montant négatif = écriture inverse d'un versement erroné. */
export const cashHandovers = app.table(
  'cash_handovers',
  {
    id: uuid('id').primaryKey(),
    agencyId: agencyId(),
    driverId: uuid('driver_id')
      .notNull()
      .references(() => drivers.id),
    amount: bigint('amount', { mode: 'number' }).notNull(),
    reverses: uuid('reverses'), // versement annulé par cette écriture inverse
    note: text('note'),
    number: integer('number'), // reçu de versement n°, par agence (vide seulement avant la migration de numérotation)
    clientRequestId: uuid('client_request_id').notNull(),
    createdBy: author(),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('cash_handovers_request').on(t.agencyId, t.clientRequestId),
    uniqueIndex('cash_handovers_number').on(t.agencyId, t.number),
    index('cash_handovers_driver').on(t.agencyId, t.driverId, t.createdAt),
    check('cash_handovers_amount', sql`${t.amount} <> 0`),
    check('cash_handovers_note', sql`char_length(${t.note}) <= 200`),
  ],
);

/** Écart de caisse ; le propriétaire décide une seule fois : à récupérer plus tard ou perte. */
export const cashDiscrepancies = app.table(
  'cash_discrepancies',
  {
    id: uuid('id').primaryKey(),
    agencyId: agencyId(),
    driverId: uuid('driver_id')
      .notNull()
      .references(() => drivers.id),
    amount: bigint('amount', { mode: 'number' }).notNull(),
    reason: text('reason').notNull(),
    decision: text('decision'),
    decidedBy: author('decided_by'),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
    createdBy: author(),
    createdAt: createdAt(),
  },
  (t) => [
    index('cash_discrepancies_driver').on(t.agencyId, t.driverId),
    check('cash_discrepancies_amount', sql`${t.amount} > 0`),
    check('cash_discrepancies_reason', sql`char_length(${t.reason}) between 3 and 200`),
    check('cash_discrepancies_decision', sql`${t.decision} in ('carry_over', 'loss')`),
  ],
);

/** Colis rapporté au dépôt après un échec ou une annulation après lancement. */
export const parcelReturns = app.table(
  'parcel_returns',
  {
    id: uuid('id').primaryKey(),
    agencyId: agencyId(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id),
    driverId: uuid('driver_id').references(() => drivers.id),
    createdBy: author(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex('parcel_returns_order').on(t.orderId)],
);

/** Reversement au partenaire (payout) ou paiement reçu d'un partenaire débiteur (payment), avec reçu numéroté. */
export const partnerTransfers = app.table(
  'partner_transfers',
  {
    id: uuid('id').primaryKey(),
    agencyId: agencyId(),
    partnerId: uuid('partner_id')
      .notNull()
      .references(() => partners.id),
    kind: text('kind').notNull(),
    amount: bigint('amount', { mode: 'number' }).notNull(),
    method: text('method').notNull(), // code opérateur Mobile Money, « cash » ou « other »
    payoutNumber: text('payout_number'),
    holderName: text('holder_name'),
    reference: text('reference'),
    receiptNumber: integer('receipt_number').notNull(),
    statementNumber: integer('statement_number'), // relevé concerné, pour le reçu
    reverses: uuid('reverses'),
    clientRequestId: uuid('client_request_id').notNull(),
    createdBy: author(),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('partner_transfers_request').on(t.agencyId, t.clientRequestId),
    uniqueIndex('partner_transfers_receipt').on(t.agencyId, t.receiptNumber),
    index('partner_transfers_partner').on(t.agencyId, t.partnerId, t.createdAt),
    check('partner_transfers_kind', sql`${t.kind} in ('payout', 'payment')`),
    check('partner_transfers_amount', sql`${t.amount} <> 0`),
    check('partner_transfers_reference', sql`char_length(${t.reference}) <= 80`),
  ],
);

/** Relevé du soir : seuls le numéro, le jour et les totaux sont gardés ; le document se régénère depuis les commandes. */
export const statements = app.table(
  'statements',
  {
    id: uuid('id').primaryKey(),
    agencyId: agencyId(),
    partnerId: uuid('partner_id')
      .notNull()
      .references(() => partners.id),
    number: integer('number').notNull(),
    day: date('day').notNull(),
    collected: bigint('collected', { mode: 'number' }).notNull(),
    fees: bigint('fees', { mode: 'number' }).notNull(),
    net: bigint('net', { mode: 'number' }).notNull(),
    balance: bigint('balance', { mode: 'number' }).notNull(), // à reverser (négatif : le partenaire doit)
    sentAt: timestamp('sent_at', { withTimezone: true }),
    createdBy: author(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex('statements_partner_day').on(t.agencyId, t.partnerId, t.day), uniqueIndex('statements_number').on(t.agencyId, t.number)],
);

/** Contestation d'une ligne par le partenaire (CDC § 8.7.5), traitée avec l'historique de la commande. */
export const disputes = app.table(
  'disputes',
  {
    id: uuid('id').primaryKey(),
    agencyId: agencyId(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id),
    partnerId: uuid('partner_id')
      .notNull()
      .references(() => partners.id),
    claim: text('claim').notNull(),
    response: text('response'),
    openedBy: author('opened_by'),
    closedBy: author('closed_by'),
    closedAt: timestamp('closed_at', { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    index('disputes_open').on(t.agencyId).where(sql`${t.closedAt} is null`),
    check('disputes_claim', sql`char_length(${t.claim}) between 3 and 500`),
    check('disputes_response', sql`char_length(${t.response}) <= 500`),
  ],
);

/** Numéros des relevés et des reçus, par agence, sans trou. */
export const moneyCounters = app.table('money_counters', {
  agencyId: uuid('agency_id')
    .primaryKey()
    .references(() => agencies.id, { onDelete: 'cascade' }),
  statement: integer('statement').notNull().default(0),
  receipt: integer('receipt').notNull().default(0),
  goodsReceipt: integer('goods_receipt').notNull().default(0), // bons de réception (lot 6)
  handover: integer('handover').notNull().default(0), // reçus de versement des livreurs
});
