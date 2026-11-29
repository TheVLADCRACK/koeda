import { index, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { agencies, app } from './app.ts';
import { drivers } from './network.ts';

// App livreur (CDC § 7.4, § 8.5) : un téléphone activé par code reçoit un jeton (Bearer) ; seule son empreinte est stockée.
const ts = (name: string) => timestamp(name, { withTimezone: true });

export const driverSessions = app.table(
  'driver_sessions',
  {
    id: uuid('id').primaryKey(),
    agencyId: uuid('agency_id')
      .notNull()
      .references(() => agencies.id, { onDelete: 'cascade' }),
    driverId: uuid('driver_id')
      .notNull()
      .references(() => drivers.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull(),
    device: text('device'),
    appVersion: text('app_version'),
    pushToken: text('push_token'), // FCM, quand Firebase sera branché
    lastSeenAt: ts('last_seen_at').notNull().defaultNow(),
    revokedAt: ts('revoked_at'), // « Session fermée par l'agence »
    createdAt: ts('created_at').notNull().defaultNow(),
  },
  (t) => [uniqueIndex('driver_sessions_token').on(t.tokenHash), index('driver_sessions_driver').on(t.driverId)],
);
