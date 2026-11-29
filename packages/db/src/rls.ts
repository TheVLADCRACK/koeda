import { sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import type * as schema from './schema/index.ts';

type Db = NodePgDatabase<typeof schema>;
export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];

/** Agence nulle : pour retrouver l'agence d'un utilisateur avant de la connaître. */
export const NO_AGENCY = '00000000-0000-0000-0000-000000000000';

/**
 * Exécute `fn` dans une transaction où la RLS voit l'agence et l'utilisateur donnés (docs/DATABASE.md § 6).
 * L'agence vient toujours de la session côté serveur, jamais du client.
 */
export function withRls<T>(db: Db, ctx: { agencyId: string; actorId: string }, fn: (tx: Tx) => Promise<T>) {
  return db.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('app.agency_id', ${ctx.agencyId}, true), set_config('app.actor_id', ${ctx.actorId}, true)`,
    );
    return fn(tx);
  });
}
