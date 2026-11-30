import 'server-only';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import * as schema from '@/db/schema';
import { env } from './env';

type Db = NodePgDatabase<typeof schema>;
const g = globalThis as unknown as { siteDb?: Db };

// Connexion créée au premier usage (pas à l'import : le build n'exige pas la base). Un pool par processus,
// connexion poolée Neon (pgbouncer) ; délai large pour le réveil de Neon après une mise en veille.
function instance(): Db {
  if (!g.siteDb) {
    const pool = new pg.Pool({ connectionString: env().DATABASE_URL, max: 5, idleTimeoutMillis: 20_000, connectionTimeoutMillis: 15_000, keepAlive: true });
    pool.on('error', (e) => console.error('[db] connexion perdue', e.message));
    g.siteDb = drizzle(pool, { schema });
  }
  return g.siteDb;
}

export const db = new Proxy({} as Db, { get: (_, key) => Reflect.get(instance(), key) });
export { schema };
