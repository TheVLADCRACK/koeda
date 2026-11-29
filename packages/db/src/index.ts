import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import * as schema from './schema/index.ts';

export { schema };
export { NO_AGENCY, withRls, type Tx } from './rls.ts';

export function createDb(connectionString: string) {
  const pool = new pg.Pool({ connectionString, max: 10 });
  return { pool, db: drizzle(pool, { schema }) };
}
export { listen } from './listen.ts';
