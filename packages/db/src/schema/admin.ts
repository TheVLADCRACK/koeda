import { sql } from 'drizzle-orm';
import { boolean, check, index, integer, jsonb, pgSchema, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { agencies } from './app.ts';

// Console d'administration (CDC § 8.17) : comptes séparés des comptes agences, rôle koeda_admin_ops.
export const admin = pgSchema('admin');
// Exploitation de la plateforme : aucune donnée personnelle ; lu par apps/app, écrit par la console.
export const ops = pgSchema('ops');

const ts = (name: string) => timestamp(name, { withTimezone: true });

/** Better Auth (apps/admin) : super_admin (tout) ou support (lecture + réponses au support). */
export const adminUser = admin.table('user', {
  id: uuid('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('email_verified').notNull().default(true),
  image: text('image'),
  role: text('role').$type<'super_admin' | 'support'>().notNull().default('support'),
  twoFactorEnabled: boolean('two_factor_enabled').notNull().default(true), // code e-mail à chaque connexion
  createdAt: ts('created_at').notNull().defaultNow(),
  updatedAt: ts('updated_at').notNull().defaultNow(),
}, (t) => [check('admin_user_role', sql`${t.role} in ('super_admin', 'support')`)]);

export const adminSession = admin.table('session', {
  id: uuid('id').primaryKey(),
  token: text('token').notNull().unique(),
  userId: uuid('user_id').notNull().references(() => adminUser.id, { onDelete: 'cascade' }),
  expiresAt: ts('expires_at').notNull(),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  createdAt: ts('created_at').notNull().defaultNow(),
  updatedAt: ts('updated_at').notNull().defaultNow(),
});

export const adminAccount = admin.table('account', {
  id: uuid('id').primaryKey(),
  userId: uuid('user_id').notNull().references(() => adminUser.id, { onDelete: 'cascade' }),
  accountId: text('account_id').notNull(),
  providerId: text('provider_id').notNull(),
  password: text('password'),
  accessToken: text('access_token'),
  refreshToken: text('refresh_token'),
  idToken: text('id_token'),
  accessTokenExpiresAt: ts('access_token_expires_at'),
  refreshTokenExpiresAt: ts('refresh_token_expires_at'),
  scope: text('scope'),
  createdAt: ts('created_at').notNull().defaultNow(),
  updatedAt: ts('updated_at').notNull().defaultNow(),
});

export const adminVerification = admin.table('verification', {
  id: uuid('id').primaryKey(),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: ts('expires_at').notNull(),
  createdAt: ts('created_at').notNull().defaultNow(),
  updatedAt: ts('updated_at').notNull().defaultNow(),
});

export const adminTwoFactor = admin.table('two_factor', {
  id: uuid('id').primaryKey(),
  secret: text('secret').notNull(),
  backupCodes: text('backup_codes').notNull(),
  userId: uuid('user_id').notNull().references(() => adminUser.id, { onDelete: 'cascade' }),
  verified: boolean('verified').default(true),
  failedVerificationCount: integer('failed_verification_count').default(0),
  lockedUntil: ts('locked_until'),
});

/** Journal des actions de la console (CDC § 8.17.14) : en ajout seulement, auteur réel. */
export const adminAudit = admin.table(
  'audit_log',
  {
    id: uuid('id').primaryKey(),
    actorId: uuid('actor_id').references(() => adminUser.id, { onDelete: 'set null' }),
    actorName: text('actor_name').notNull(), // gardé même si l'administrateur est retiré
    kind: text('kind').notNull(),
    agencyId: uuid('agency_id'), // sans clé étrangère : l'historique survit à la suppression d'une agence
    data: jsonb('data').notNull().default({}),
    requestId: uuid('request_id'), // idempotence : un double clic n'enregistre qu'une action
    createdAt: ts('created_at').notNull().defaultNow(),
  },
  (t) => [index('audit_created').on(t.createdAt), index('audit_agency').on(t.agencyId, t.createdAt), uniqueIndex('audit_request').on(t.requestId)],
);

/** Notes internes sur une agence, invisibles de l'agence. */
export const agencyNotes = admin.table(
  'agency_notes',
  {
    id: uuid('id').primaryKey(),
    agencyId: uuid('agency_id').notNull().references(() => agencies.id, { onDelete: 'cascade' }),
    authorName: text('author_name').notNull(),
    text: text('text').notNull(),
    createdAt: ts('created_at').notNull().defaultNow(),
  },
  (t) => [index('agency_notes_agency').on(t.agencyId, t.createdAt), check('agency_notes_text', sql`char_length(${t.text}) between 1 and 2000`)],
);

/** Agence suspendue par la plateforme (A-40) : plus aucune écriture ; la ligne est supprimée à la réactivation. */
export const suspensions = ops.table('suspensions', {
  agencyId: uuid('agency_id').primaryKey().references(() => agencies.id, { onDelete: 'cascade' }),
  reason: text('reason').notNull(),
  createdAt: ts('created_at').notNull().defaultNow(),
});

/** Maintenance (C-21) : plateforme entière ou paiements ; message par langue. */
export const maintenance = ops.table(
  'maintenance',
  {
    id: uuid('id').primaryKey(),
    scope: text('scope').$type<'platform' | 'payments'>().notNull(),
    message: jsonb('message').$type<{ fr: string; en: string }>().notNull(),
    reason: text('reason'),
    startsAt: ts('starts_at').notNull(),
    endsAt: ts('ends_at'), // fin prévue (affichage)
    endedAt: ts('ended_at'), // rétablie
    createdBy: text('created_by').notNull(),
    createdAt: ts('created_at').notNull().defaultNow(),
  },
  (t) => [check('maintenance_scope', sql`${t.scope} in ('platform', 'payments')`)],
);

/** Erreurs serveur regroupées (C-19) : une ligne par erreur distincte, sans données personnelles. */
export const errorGroups = ops.table(
  'error_groups',
  {
    id: uuid('id').primaryKey(),
    fingerprint: text('fingerprint').notNull().unique(),
    code: text('code').notNull().unique(), // KOE-XXXXX, montré à l'utilisateur
    source: text('source').notNull(), // api, navigateur, livreur
    route: text('route'),
    message: text('message').notNull(),
    stack: text('stack'),
    count: integer('count').notNull().default(1),
    agencies: uuid('agencies').array().notNull().default(sql`'{}'::uuid[]`),
    lastRequestId: text('last_request_id'),
    status: text('status').$type<'new' | 'open' | 'resolved' | 'ignored'>().notNull().default('new'),
    firstAt: ts('first_at').notNull().defaultNow(),
    lastAt: ts('last_at').notNull().defaultNow(),
  },
  (t) => [index('error_groups_last').on(t.lastAt), check('error_groups_status', sql`${t.status} in ('new', 'open', 'resolved', 'ignored')`)],
);
