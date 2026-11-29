// Applique les migrations Drizzle puis les fichiers SQL manuels (droits, RLS, assertions).
// Rôle koeda_owner uniquement. Les fichiers de manual/ sont idempotents et rejoués à chaque fois.
import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import pg from 'pg';

const url = process.env.MIGRATION_DATABASE_URL;
if (!url) throw new Error('MIGRATION_DATABASE_URL manquant (voir .env.example)');

const root = new URL('..', import.meta.url);
const client = new pg.Client({ connectionString: url });
await client.connect();
try {
  await migrate(drizzle(client), { migrationsFolder: fileURLToPath(new URL('migrations', root)) });
  const dir = new URL('manual/', root);
  const files = (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort();
  for (const file of files) {
    await client.query('BEGIN');
    try {
      await client.query(await readFile(new URL(file, dir), 'utf8'));
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw new Error(`Échec de manual/${file}`, { cause: error });
    }
    console.log(`manual/${file} appliqué`);
  }
} finally {
  await client.end();
}
