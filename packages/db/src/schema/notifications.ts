import { sql } from 'drizzle-orm';
import { check, index, jsonb, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { agencies, app } from './app.ts';
import { user } from './auth.ts';

// Centre de notifications et Web Push du back-office (CDC § 8.11, A-36, A-47).
const ts = (name: string) => timestamp(name, { withTimezone: true });
const agencyId = () =>
  uuid('agency_id')
    .notNull()
    .references(() => agencies.id, { onDelete: 'cascade' });
const userId = () =>
  uuid('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' });

export const NOTIFICATION_KINDS = ['partner_order', 'cash_gap', 'support_reply', 'subscription'] as const;

/** Notification d'un utilisateur : texte traduit à l'affichage (type + données), lien vers la section ; effacée après 30 jours. */
export const notifications = app.table(
  'notifications',
  {
    id: uuid('id').primaryKey(),
    agencyId: agencyId(),
    userId: userId(),
    kind: text('kind').notNull(),
    data: jsonb('data').notNull().default({}),
    link: text('link').notNull(),
    readAt: ts('read_at'),
    createdAt: ts('created_at').notNull().defaultNow(),
  },
  (t) => [index('notifications_user').on(t.userId, t.createdAt), check('notifications_link', sql`${t.link} like '/%'`)],
);

/** Préférences par utilisateur (A-47) : { type: { sound, browser, email } } ; absent = activé. */
export const notificationPrefs = app.table(
  'notification_prefs',
  {
    agencyId: agencyId(),
    userId: userId().primaryKey(),
    prefs: jsonb('prefs').$type<Record<string, { sound?: boolean; browser?: boolean; email?: boolean }>>().notNull().default({}),
    updatedAt: ts('updated_at').notNull().defaultNow(),
  },
);

/** Abonnement Web Push d'un navigateur ; supprimé quand le service push le refuse (404/410). */
export const pushSubscriptions = app.table(
  'push_subscriptions',
  {
    id: uuid('id').primaryKey(),
    agencyId: agencyId(),
    userId: userId(),
    endpoint: text('endpoint').notNull(),
    p256dh: text('p256dh').notNull(),
    auth: text('auth').notNull(),
    userAgent: text('user_agent'),
    createdAt: ts('created_at').notNull().defaultNow(),
  },
  (t) => [uniqueIndex('push_subscriptions_endpoint').on(t.endpoint), index('push_subscriptions_user').on(t.userId), check('push_endpoint_https', sql`${t.endpoint} like 'https://%'`)],
);

/** Vue, clic ou fermeture d'un message du centre d'alertes, une fois par utilisateur (statistiques C-31). */
export const announcementEvents = app.table(
  'announcement_events',
  {
    id: uuid('id').primaryKey(),
    agencyId: agencyId(),
    userId: userId(),
    announcementId: uuid('announcement_id').notNull(),
    kind: text('kind').$type<'view' | 'click' | 'dismiss'>().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('announcement_events_once').on(t.announcementId, t.userId, t.kind), index('announcement_events_ann').on(t.announcementId), check('announcement_events_kind', sql`${t.kind} in ('view', 'click', 'dismiss')`)],
);

