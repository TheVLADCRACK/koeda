import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  dialect: 'postgresql',
  schema: './db/schema.ts',
  out: './db/migrations',
  schemaFilter: ['public'], // neon_auth est géré par Neon
  dbCredentials: { url: process.env.DATABASE_URL_OWNER ?? '' },
});
