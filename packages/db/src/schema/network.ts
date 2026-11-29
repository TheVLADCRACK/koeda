import { sql } from 'drizzle-orm';
import { bigint, boolean, check, index, smallint, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { agencies, app } from './app.ts';
import { mobileMoneyOperators } from './ref.ts';

const createdAt = timestamp('created_at', { withTimezone: true }).notNull().defaultNow();
const updatedAt = timestamp('updated_at', { withTimezone: true }).notNull().defaultNow();
const agencyId = () =>
  uuid('agency_id')
    .notNull()
    .references(() => agencies.id, { onDelete: 'cascade' });
const e164 = (col: string) => sql.raw(`"${col}" ~ '^\\+[1-9][0-9]{6,14}$'`);

// Partenaire (CDC § 8.2.1) : le nom commercial est l'identifiant que tout le monde utilise.
export const partners = app.table(
  'partners',
  {
    id: uuid('id').primaryKey(),
    agencyId: agencyId(),
    displayName: text('display_name').notNull(),
    phone: text('phone').notNull(),
    whatsapp: text('whatsapp').notNull(),
    type: text('type').notNull().default('ecommerce'),
    payoutFrequency: text('payout_frequency').notNull().default('daily'),
    notes: text('notes'),
    stockEnabled: boolean('stock_enabled').notNull().default(false), // gestion du stock (CDC § 8.8), partenaire par partenaire
    status: text('status').notNull().default('active'),
    createdAt,
    updatedAt,
  },
  (t) => [
    uniqueIndex('partners_agency_name').on(t.agencyId, sql`lower(${t.displayName})`),
    check('partners_name_length', sql`char_length(${t.displayName}) between 1 and 80`),
    check('partners_phone', e164('phone')),
    check('partners_whatsapp', e164('whatsapp')),
    check('partners_type', sql`${t.type} in ('ecommerce', 'restaurant', 'shop', 'pharmacy', 'other')`),
    check('partners_frequency', sql`${t.payoutFrequency} in ('daily', 'weekly')`),
    check('partners_status', sql`${t.status} in ('active', 'suspended', 'archived')`),
    check('partners_notes_length', sql`char_length(${t.notes}) <= 1000`),
  ],
);

// Numéros de reversement (deux au plus, CDC § 8.2.1) : opérateur du catalogue KPay ou libellé libre hors catalogue.
export const partnerPayoutNumbers = app.table(
  'partner_payout_numbers',
  {
    id: uuid('id').primaryKey(),
    agencyId: agencyId(),
    partnerId: uuid('partner_id')
      .notNull()
      .references(() => partners.id, { onDelete: 'cascade' }),
    operatorCode: text('operator_code').references(() => mobileMoneyOperators.code),
    operatorOther: text('operator_other'),
    number: text('number').notNull(),
    holderName: text('holder_name').notNull(),
    position: smallint('position').notNull(),
  },
  (t) => [
    uniqueIndex('payout_numbers_partner_position').on(t.partnerId, t.position),
    check('payout_numbers_position', sql`${t.position} in (1, 2)`),
    check('payout_numbers_operator', sql`(${t.operatorCode} is null) <> (${t.operatorOther} is null)`),
    check('payout_numbers_number', e164('number')),
    check('payout_numbers_holder', sql`char_length(${t.holderName}) between 1 and 80`),
  ],
);

// Livreur (CDC § 7.4). Lot 2 : fiche côté agence ; code d'activation et application au lot 3.
export const drivers = app.table(
  'drivers',
  {
    id: uuid('id').primaryKey(),
    agencyId: agencyId(),
    name: text('name').notNull(),
    phone: text('phone').notNull(),
    status: text('status').notNull().default('pending'),
    createdAt,
    updatedAt,
  },
  (t) => [
    uniqueIndex('drivers_agency_phone').on(t.agencyId, t.phone).where(sql`${t.status} <> 'deleted'`),
    check('drivers_name_length', sql`char_length(${t.name}) between 1 and 80`),
    check('drivers_phone', e164('phone')),
    check('drivers_status', sql`${t.status} in ('pending', 'active', 'suspended', 'deleted')`),
  ],
);

// Zones et tarifs, facultatives (CDC § 8.1.1). Montant en unités mineures de la devise de l'agence.
export const zones = app.table(
  'zones',
  {
    id: uuid('id').primaryKey(),
    agencyId: agencyId(),
    name: text('name').notNull(),
    fee: bigint('fee', { mode: 'number' }).notNull(),
    position: smallint('position').notNull().default(0),
    createdAt,
    updatedAt,
  },
  (t) => [
    uniqueIndex('zones_agency_name').on(t.agencyId, sql`lower(${t.name})`),
    check('zones_name_length', sql`char_length(${t.name}) between 1 and 40`),
    check('zones_fee', sql`${t.fee} >= 0`),
  ],
);

// Un quartier n'appartient qu'à une zone ; `normalized` sert à la reconnaissance tolérante.
export const zonePlaces = app.table(
  'zone_places',
  {
    id: uuid('id').primaryKey(),
    agencyId: agencyId(),
    zoneId: uuid('zone_id')
      .notNull()
      .references(() => zones.id, { onDelete: 'cascade' }),
    place: text('place').notNull(),
    normalized: text('normalized').notNull(),
  },
  (t) => [
    uniqueIndex('zone_places_agency_normalized').on(t.agencyId, t.normalized),
    index('zone_places_zone').on(t.zoneId),
    check('zone_places_length', sql`char_length(${t.place}) between 1 and 80`),
  ],
);

// Motifs d'annulation et d'échec (CDC § 8.1.2) : motifs livrés (clé traduite) ou ajoutés (libellé).
export const reasons = app.table(
  'reasons',
  {
    id: uuid('id').primaryKey(),
    agencyId: agencyId(),
    kind: text('kind').notNull(),
    defaultKey: text('default_key'),
    label: text('label'),
    hidden: boolean('hidden').notNull().default(false),
    position: smallint('position').notNull().default(0),
    createdAt,
  },
  (t) => [
    uniqueIndex('reasons_agency_default').on(t.agencyId, t.kind, t.defaultKey),
    check('reasons_kind', sql`${t.kind} in ('cancel', 'failure')`),
    check('reasons_label', sql`${t.defaultKey} is not null or char_length(${t.label}) between 1 and 60`),
  ],
);


// Code d'activation d'un livreur (CDC § 7.4) : 6 chiffres, haché (HMAC), 10 minutes, usage unique, 5 essais faux au plus.
// Un nouveau code remplace l'ancien (ligne précédente marquée remplacée).
export const driverActivationCodes = app.table(
  'driver_activation_codes',
  {
    id: uuid('id').primaryKey(),
    agencyId: agencyId(),
    driverId: uuid('driver_id')
      .notNull()
      .references(() => drivers.id, { onDelete: 'cascade' }),
    codeHash: text('code_hash').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    attempts: smallint('attempts').notNull().default(0),
    usedAt: timestamp('used_at', { withTimezone: true }),
    replacedAt: timestamp('replaced_at', { withTimezone: true }),
    createdBy: uuid('created_by'),
    createdAt,
  },
  (t) => [index('driver_codes_driver').on(t.driverId, t.createdAt)],
);
