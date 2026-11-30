import { sql } from 'drizzle-orm';
import { bigserial, boolean, check, date, index, integer, jsonb, pgSchema, primaryKey, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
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

/**
 * Suppression définitive d'une agence (C-22, CDC § 8.17.13) : motif, nom tapé, code e-mail, puis 7 jours annulables.
 * L'effacement lui-même sera exécuté par la tâche de nuit (worker) ; la ligne garde le nom après suppression.
 */
export const deletionRequests = admin.table(
  'deletion_requests',
  {
    id: uuid('id').primaryKey(),
    agencyId: uuid('agency_id').references(() => agencies.id, { onDelete: 'set null' }),
    agencyName: text('agency_name').notNull(),
    reason: text('reason').notNull(),
    status: text('status').$type<'code' | 'scheduled' | 'cancelled' | 'done'>().notNull().default('code'),
    requestedBy: uuid('requested_by').references(() => adminUser.id, { onDelete: 'set null' }),
    requestedByName: text('requested_by_name').notNull(),
    codeHash: text('code_hash'),
    codeExpiresAt: ts('code_expires_at'),
    codeAttempts: integer('code_attempts').notNull().default(0),
    executeAt: ts('execute_at'),
    cancelledByName: text('cancelled_by_name'),
    cancelledAt: ts('cancelled_at'),
    executedAt: ts('executed_at'),
    requestId: uuid('request_id').notNull(),
    createdAt: ts('created_at').notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('deletion_request').on(t.requestId),
    index('deletion_status').on(t.status, t.createdAt),
    // une seule demande en cours par agence
    uniqueIndex('deletion_open').on(t.agencyId).where(sql`${t.status} in ('code', 'scheduled')`),
    check('deletion_status_check', sql`${t.status} in ('code', 'scheduled', 'cancelled', 'done')`),
  ],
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
    scope: text('scope').$type<'platform' | 'payments' | 'backoffice' | 'partner' | 'driver'>().notNull(),
    message: jsonb('message').$type<{ fr: string; en: string }>().notNull(),
    reason: text('reason'),
    startsAt: ts('starts_at').notNull(),
    endsAt: ts('ends_at'), // fin prévue (affichage)
    endedAt: ts('ended_at'), // rétablie
    createdBy: text('created_by').notNull(),
    createdAt: ts('created_at').notNull().defaultNow(),
  },
  (t) => [check('maintenance_scope', sql`${t.scope} in ('platform', 'payments', 'backoffice', 'partner', 'driver')`)],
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

/**
 * Aiguillage des paiements (décision du 30/11) : une seule ligne. `auto` = KPay d'abord, SasPay en relais ;
 * `kpay_down_until` est posé par l'application après 3 pannes KPay en 5 minutes.
 */
export const paymentRouting = ops.table(
  'payment_routing',
  {
    id: integer('id').primaryKey(),
    mode: text('mode').$type<'auto' | 'kpay' | 'saspay'>().notNull().default('auto'),
    kpayDownUntil: ts('kpay_down_until'),
    kpayDownReason: text('kpay_down_reason'),
    updatedBy: text('updated_by'),
    updatedAt: ts('updated_at').notNull().defaultNow(),
  },
  (t) => [check('payment_routing_single', sql`${t.id} = 1`), check('payment_routing_mode', sql`${t.mode} in ('auto', 'kpay', 'saspay')`)],
);

/** Monitoring (C-18) : un test par minute et par service (worker), cumulé par jour ; aucune donnée personnelle. */
export const healthChecks = ops.table(
  'health_checks',
  {
    service: text('service').notNull(),
    day: date('day').notNull(),
    ok: integer('ok').notNull().default(0),
    total: integer('total').notNull().default(0),
    lastOk: boolean('last_ok'),
    lastNote: text('last_note'),
    lastAt: ts('last_at'),
  },
  (t) => [primaryKey({ columns: [t.service, t.day] })],
);

/** Durées des routes de l'API, cumulées par heure (histogramme fixe : médiane et 95e centile sans stocker chaque requête). */
export const routeStats = ops.table(
  'route_stats',
  {
    hour: ts('hour').notNull(),
    route: text('route').notNull(),
    count: integer('count').notNull(),
    errors: integer('errors').notNull(),
    buckets: integer('buckets').array().notNull(),
  },
  (t) => [primaryKey({ columns: [t.hour, t.route] })],
);

/** Charge du serveur relevée chaque minute par le worker (dernière valeur par minute, gardée 30 jours). */
export const hostMetrics = ops.table('host_metrics', {
  at: ts('at').primaryKey(),
  cpu: integer('cpu').notNull(), // %
  memory: integer('memory').notNull(), // %
  disk: integer('disk').notNull(), // %
  cores: integer('cores').notNull(),
  memoryGb: integer('memory_gb').notNull(),
});

/** Journaux de l'application (C-35) : écritures, lenteurs et erreurs de l'API, tâches du worker ; 30 jours, sans donnée personnelle. */
export const appLogs = ops.table(
  'app_logs',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    at: ts('at').notNull().defaultNow(),
    level: text('level').$type<'info' | 'warn' | 'error'>().notNull(),
    service: text('service').notNull(), // api, worker
    requestId: text('request_id'),
    message: text('message').notNull(),
  },
  (t) => [index('app_logs_at').on(t.at)],
);

type Text = { fr: string; en: string };
/**
 * Centre d'alertes (C-31, C-32, CDC § 8.17.8) : message affiché dans le back-office des agences ciblées.
 * Les destinataires sont figés à l'envoi (`agency_ids`) ; statistiques dans app.announcement_events.
 */
export const announcements = ops.table(
  'announcements',
  {
    id: uuid('id').primaryKey(),
    title: jsonb('title').$type<Text>().notNull(),
    body: jsonb('body').$type<Text>().notNull(),
    cta: jsonb('cta').$type<Text>(), // libellé du bouton (facultatif)
    ctaUrl: text('cta_url'), // chemin du back-office, ex. /partners
    target: jsonb('target').$type<{ kind: 'all' | 'plan' | 'country' | 'status' | 'list'; values: string[] }>().notNull(),
    agencyIds: uuid('agency_ids').array().notNull(),
    status: text('status').$type<'draft' | 'live' | 'stopped'>().notNull().default('draft'),
    startsAt: ts('starts_at').notNull(),
    endsAt: ts('ends_at'),
    createdBy: text('created_by').notNull(),
    createdAt: ts('created_at').notNull().defaultNow(),
  },
  (t) => [index('announcements_live').on(t.status, t.startsAt), check('announcements_status', sql`${t.status} in ('draft', 'live', 'stopped')`), check('announcements_cta_url', sql`${t.ctaUrl} is null or ${t.ctaUrl} ~ '^/[a-z0-9/_-]*$'`)],
);

