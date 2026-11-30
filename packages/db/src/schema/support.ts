import { sql } from 'drizzle-orm';
import { boolean, check, index, integer, jsonb, smallint, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { admin, ops } from './admin.ts';
import { agencies, app } from './app.ts';
import { user } from './auth.ts';
import { drivers, partners } from './network.ts';

// Support intégré (CDC § 8.14) : chat agence ↔ équipe Koeda, FAQ, réponses enregistrées.
const ts = (name: string) => timestamp(name, { withTimezone: true });

/** Conversation : open = l'agence attend une réponse ; waiting = Koeda a répondu ; resolved = close. */
export const supportConversations = app.table(
  'support_conversations',
  {
    id: uuid('id').primaryKey(),
    agencyId: uuid('agency_id')
      .notNull()
      .references(() => agencies.id, { onDelete: 'cascade' }),
    subject: text('subject').notNull(),
    status: text('status').$type<'open' | 'waiting' | 'resolved'>().notNull().default('open'),
    unreadByAgency: boolean('unread_by_agency').notNull().default(false),
    lastMessageAt: ts('last_message_at').notNull().defaultNow(),
    createdBy: uuid('created_by').references(() => user.id, { onDelete: 'set null' }),
    // Conversation d'un partenaire (espace partenaire) ou d'un livreur (app) ; les deux vides = équipe de l'agence.
    partnerId: uuid('partner_id').references(() => partners.id, { onDelete: 'cascade' }),
    driverId: uuid('driver_id').references(() => drivers.id, { onDelete: 'cascade' }),
    createdAt: ts('created_at').notNull().defaultNow(),
  },
  (t) => [
    index('support_conversations_agency').on(t.agencyId, t.lastMessageAt),
    index('support_conversations_status').on(t.status, t.lastMessageAt),
    check('support_conversations_status', sql`${t.status} in ('open', 'waiting', 'resolved')`),
    check('support_conversations_author', sql`${t.partnerId} is null or ${t.driverId} is null`),
  ],
);

/** Message, en ajout seulement. */
export const supportMessages = app.table(
  'support_messages',
  {
    id: uuid('id').primaryKey(),
    agencyId: uuid('agency_id')
      .notNull()
      .references(() => agencies.id, { onDelete: 'cascade' }),
    conversationId: uuid('conversation_id')
      .notNull()
      .references(() => supportConversations.id, { onDelete: 'cascade' }),
    author: text('author').$type<'agency' | 'koeda'>().notNull(),
    authorName: text('author_name').notNull(),
    body: text('body').notNull(),
    clientRequestId: uuid('client_request_id'),
    createdAt: ts('created_at').notNull().defaultNow(),
  },
  (t) => [
    index('support_messages_conversation').on(t.conversationId, t.createdAt),
    index('support_messages_request').on(t.agencyId, t.clientRequestId),
    check('support_messages_author', sql`${t.author} in ('agency', 'koeda')`),
    check('support_messages_body', sql`char_length(${t.body}) between 1 and 4000`),
  ],
);

/** FAQ montrée aux agences pendant qu'elles écrivent ; publiée aussitôt, sans redéploiement. */
export const faqEntries = ops.table(
  'faq_entries',
  {
    id: uuid('id').primaryKey(),
    category: text('category').notNull(),
    position: smallint('position').notNull().default(0),
    question: jsonb('question').$type<{ fr: string; en: string }>().notNull(),
    answer: jsonb('answer').$type<{ fr: string; en: string }>().notNull(),
    views: integer('views').notNull().default(0),
    published: boolean('published').notNull().default(true),
    updatedAt: ts('updated_at').notNull().defaultNow(),
  },
  (t) => [index('faq_entries_order').on(t.category, t.position)],
);

/** Réponses enregistrées, réutilisables dans la boîte de réception de la console. */
export const savedReplies = admin.table('saved_replies', {
  id: uuid('id').primaryKey(),
  title: text('title').notNull(),
  body: text('body').notNull(),
  createdAt: ts('created_at').notNull().defaultNow(),
});
