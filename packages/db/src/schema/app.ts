import { sql } from 'drizzle-orm';
import { bigint, boolean, char, check, pgSchema, primaryKey, smallint, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { user } from './auth.ts';
import { countries, currencies, onboardingQuestions, timezones } from './ref.ts';

export const app = pgSchema('app');

const createdAt = timestamp('created_at', { withTimezone: true }).notNull().defaultNow();
const updatedAt = timestamp('updated_at', { withTimezone: true }).notNull().defaultNow();

// Agence (CDC § 6.2 : un pays, une devise, un fuseau). docs/DATABASE.md § 3.2.
export const agencies = app.table(
  'agencies',
  {
    id: uuid('id').primaryKey(), // uuid v7 généré par le code
    name: text('name').notNull(),
    countryCode: char('country_code', { length: 2 })
      .notNull()
      .references(() => countries.code),
    currencyCode: char('currency_code', { length: 3 })
      .notNull()
      .references(() => currencies.code),
    timezone: text('timezone')
      .notNull()
      .references(() => timezones.id),
    city: text('city').notNull(),
    orderPrefix: text('order_prefix').notNull(),
    onboardingCompletedAt: timestamp('onboarding_completed_at', { withTimezone: true }),
    onboardingDriversAt: timestamp('onboarding_drivers_at', { withTimezone: true }), // étape « Vos livreurs » (A-08) faite ou remise à plus tard
    onboardingPartnersAt: timestamp('onboarding_partners_at', { withTimezone: true }), // étape « Vos partenaires » faite ou remise à plus tard
    onboardingFirstOrderAt: timestamp('onboarding_first_order_at', { withTimezone: true }), // étape « Première commande » faite ou remise à plus tard
    driverCommission: bigint('driver_commission', { mode: 'number' }), // commission fixe par livraison réussie (CDC § 8.20) ; null = désactivée
    // Paramètres · Général (A-30). Le système reçoit des commandes 24 h/24 ; ces heures ne sont que des bornes proposées à la création.
    deliveryHourStart: smallint('delivery_hour_start').notNull().default(7),
    deliveryHourEnd: smallint('delivery_hour_end').notNull().default(18),
    statementReminderHour: smallint('statement_reminder_hour').notNull().default(20),
    waitAlertMinutes: smallint('wait_alert_minutes').notNull().default(30),
    orderSoundEnabled: boolean('order_sound_enabled').notNull().default(true),
    createdAt,
    updatedAt,
  },
  (t) => [
    check('agencies_name_length', sql`char_length(${t.name}) between 1 and 80`),
    check('agencies_city_length', sql`char_length(${t.city}) between 1 and 80`),
    check('agencies_order_prefix', sql`${t.orderPrefix} ~ '^[A-Z0-9]{1,4}$'`),
    check('agencies_delivery_hours', sql`${t.deliveryHourStart} between 0 and 23 and ${t.deliveryHourEnd} between 1 and 24 and ${t.deliveryHourStart} < ${t.deliveryHourEnd}`),
    check('agencies_statement_reminder_hour', sql`${t.statementReminderHour} between 0 and 23`),
    check('agencies_wait_alert_minutes', sql`${t.waitAlertMinutes} between 1 and 240`),
  ],
);

// Membres d'une agence. Les permissions cochées appartiennent à l'utilisateur, pas au rôle (CDC § 5.2).
export const members = app.table(
  'members',
  {
    id: uuid('id').primaryKey(),
    agencyId: uuid('agency_id')
      .notNull()
      .references(() => agencies.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    isOwner: boolean('is_owner').notNull().default(false),
    roleLabel: text('role_label'), // modèle de départ, pour l'affichage seulement
    permissions: text('permissions').array().notNull().default(sql`'{}'::text[]`),
    createdAt,
    updatedAt,
  },
  (t) => [
    // V1 : un utilisateur appartient à une seule agence ; un seul propriétaire par agence.
    uniqueIndex('members_user_unique').on(t.userId),
    uniqueIndex('members_one_owner').on(t.agencyId).where(sql`${t.isOwner}`),
  ],
);

// Réponses au questionnaire, liées à la version exacte de la question (CDC § 7.6).
export const onboardingAnswers = app.table(
  'onboarding_answers',
  {
    agencyId: uuid('agency_id')
      .notNull()
      .references(() => agencies.id, { onDelete: 'cascade' }),
    questionId: uuid('question_id')
      .notNull()
      .references(() => onboardingQuestions.id),
    optionKey: text('option_key').notNull(),
    createdAt,
  },
  (t) => [primaryKey({ columns: [t.agencyId, t.questionId] })],
);

// Rôles modèles créés par l'agence (les 5 modèles livrés vivent dans le code : packages/core/permissions.ts).
export const roleTemplates = app.table(
  'role_templates',
  {
    id: uuid('id').primaryKey(),
    agencyId: uuid('agency_id')
      .notNull()
      .references(() => agencies.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    permissions: text('permissions').array().notNull().default(sql`'{}'::text[]`),
    createdAt,
    updatedAt,
  },
  (t) => [
    uniqueIndex('role_templates_agency_name').on(t.agencyId, sql`lower(${t.name})`),
    check('role_templates_name_length', sql`char_length(${t.name}) between 1 and 40`),
  ],
);

// Invitation d'un employé : lien à usage unique, valable 7 jours ; seule l'empreinte du jeton est gardée.
export const invitations = app.table(
  'invitations',
  {
    id: uuid('id').primaryKey(),
    agencyId: uuid('agency_id')
      .notNull()
      .references(() => agencies.id, { onDelete: 'cascade' }),
    email: text('email').notNull(),
    firstName: text('first_name').notNull(),
    lastName: text('last_name').notNull(),
    phone: text('phone').notNull(),
    roleLabel: text('role_label').notNull(), // modèle de départ, pour l'affichage
    permissions: text('permissions').array().notNull().default(sql`'{}'::text[]`),
    tokenHash: text('token_hash').notNull().unique(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    acceptedAt: timestamp('accepted_at', { withTimezone: true }),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    invitedBy: uuid('invited_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt,
  },
  (t) => [
    uniqueIndex('invitations_pending_email')
      .on(t.agencyId, t.email)
      .where(sql`${t.acceptedAt} is null and ${t.revokedAt} is null`),
    check('invitations_phone_e164', sql`${t.phone} ~ '^\\+[1-9][0-9]{6,14}$'`),
  ],
);
