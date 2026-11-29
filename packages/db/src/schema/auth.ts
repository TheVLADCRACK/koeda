import { sql } from 'drizzle-orm';
import { boolean, char, check, index, integer, pgSchema, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { countries } from './ref.ts';

// Tables Better Auth (modèles user, session, account, verification) + champs Koeda (CDC § 7.1).
export const auth = pgSchema('auth');

const createdAt = timestamp('created_at', { withTimezone: true }).notNull().defaultNow();
const updatedAt = timestamp('updated_at', { withTimezone: true }).notNull().defaultNow();
const e164 = (column: string) => sql`${sql.identifier(column)} ~ '^\\+[1-9][0-9]{6,14}$'`;

export const user = auth.table(
  'user',
  {
    id: uuid('id').primaryKey(),
    name: text('name').notNull(),
    email: text('email').notNull().unique(),
    emailVerified: boolean('email_verified').notNull().default(false),
    image: text('image'),
    firstName: text('first_name'),
    lastName: text('last_name'),
    countryCode: char('country_code', { length: 2 }).references(() => countries.code),
    phone: text('phone'),
    whatsapp: text('whatsapp'),
    marketingOptIn: boolean('marketing_opt_in').notNull().default(false),
    termsAcceptedAt: timestamp('terms_accepted_at', { withTimezone: true }),
    locale: text('locale').notNull().default('fr'),
    createdAt,
    updatedAt,
  },
  (t) => [
    check('user_phone_e164', sql`${t.phone} IS NULL OR ${e164('phone')}`),
    check('user_whatsapp_e164', sql`${t.whatsapp} IS NULL OR ${e164('whatsapp')}`),
    check('user_locale', sql`${t.locale} IN ('fr', 'en')`),
  ],
);

export const session = auth.table(
  'session',
  {
    id: uuid('id').primaryKey(),
    token: text('token').notNull().unique(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    userId: uuid('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    createdAt,
    updatedAt,
  },
  (t) => [index('session_user_id_idx').on(t.userId)],
);

export const account = auth.table(
  'account',
  {
    id: uuid('id').primaryKey(),
    accountId: text('account_id').notNull(),
    providerId: text('provider_id').notNull(),
    userId: uuid('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: timestamp('access_token_expires_at', { withTimezone: true }),
    refreshTokenExpiresAt: timestamp('refresh_token_expires_at', { withTimezone: true }),
    scope: text('scope'),
    password: text('password'),
    createdAt,
    updatedAt,
  },
  (t) => [index('account_user_id_idx').on(t.userId)],
);

export const verification = auth.table(
  'verification',
  {
    id: uuid('id').primaryKey(),
    identifier: text('identifier').notNull(),
    value: text('value').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt,
    updatedAt,
  },
  (t) => [index('verification_identifier_idx').on(t.identifier)],
);

// Blocage après 5 échecs de connexion, par compte et par adresse IP (CDC § 7.1).
export const loginFailures = auth.table('login_failures', {
  key: text('key').primaryKey(), // "email:<adresse>" ou "ip:<adresse>"
  failures: integer('failures').notNull().default(0),
  lockedUntil: timestamp('locked_until', { withTimezone: true }),
  updatedAt,
});
