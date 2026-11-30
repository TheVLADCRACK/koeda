// Applique les migrations Drizzle puis les fichiers SQL de manual/ (droits, idempotents). Rôle site_owner.
import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import pg from 'pg';

const url = process.env.DATABASE_URL_OWNER;
if (!url) throw new Error('DATABASE_URL_OWNER manquant (voir .env.example)');

const client = new pg.Client({ connectionString: url });
await client.connect();
try {
  await migrate(drizzle(client), { migrationsFolder: fileURLToPath(new URL('migrations', import.meta.url)) });
  const dir = new URL('manual/', import.meta.url);
  for (const file of (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort()) {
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
  console.log('Migrations appliquées');
} finally {
  await client.end();
}
