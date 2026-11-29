import { createDb } from '@koeda/db';
import { env } from './env';

let instance: ReturnType<typeof createDb> | undefined;

/** Rôle koeda_admin_ops : lecture des agences, écritures limitées (manual/85_admin.sql). */
export function getDb() {
  instance ??= createDb(env().ADMIN_DATABASE_URL);
  return instance;
}
