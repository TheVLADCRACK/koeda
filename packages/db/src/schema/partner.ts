import { index, timestamp, uniqueIndex, uuid, text } from 'drizzle-orm/pg-core';
import { agencies, app } from './app.ts';
import { user } from './auth.ts';
import { partners } from './network.ts';

// Espace partenaire (CDC § 7.5, § 8.9) : un compte, relié à la fiche partenaire de chaque agence.
const ts = (name: string) => timestamp(name, { withTimezone: true });
const agencyId = () =>
  uuid('agency_id')
    .notNull()
    .references(() => agencies.id, { onDelete: 'cascade' });
const partnerId = () =>
  uuid('partner_id')
    .notNull()
    .references(() => partners.id, { onDelete: 'cascade' });

/** Fiche partenaire d'une agence ↔ compte Koeda ; supprimer la ligne retire l'accès. */
export const partnerLinks = app.table(
  'partner_links',
  {
    id: uuid('id').primaryKey(),
    agencyId: agencyId(),
    partnerId: partnerId(),
    userId: uuid('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    createdAt: ts('created_at').notNull().defaultNow(),
  },
  (t) => [uniqueIndex('partner_links_partner').on(t.partnerId), uniqueIndex('partner_links_agency_user').on(t.agencyId, t.userId), index('partner_links_user').on(t.userId)],
);

/** Invitation envoyée depuis la fiche partenaire (WhatsApp ou lien copié) ; jeton stocké en empreinte. */
export const partnerInvitations = app.table(
  'partner_invitations',
  {
    id: uuid('id').primaryKey(),
    agencyId: agencyId(),
    partnerId: partnerId(),
    tokenHash: text('token_hash').notNull().unique(),
    expiresAt: ts('expires_at').notNull(),
    acceptedAt: ts('accepted_at'),
    revokedAt: ts('revoked_at'),
    invitedBy: uuid('invited_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: ts('created_at').notNull().defaultNow(),
  },
  (t) => [index('partner_invitations_partner').on(t.agencyId, t.partnerId)],
);
