import { createDb } from '@koeda/db';
import { env } from './env';

let instance: ReturnType<typeof createDb> | undefined;

export function getDb() {
  instance ??= createDb(env().DATABASE_URL);
  return instance;
}
