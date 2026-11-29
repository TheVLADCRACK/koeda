// Intégration (app livreur) : une session n'est trouvée que par son jeton ou par sa propre agence, jamais par une autre.
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { afterAll, describe, expect, it } from 'vitest';

const url = process.env.TEST_DATABASE_URL;
if (!url) throw new Error('TEST_DATABASE_URL manquant');
const pool = new pg.Pool({ connectionString: url, max: 1 });
afterAll(() => pool.end());

describe('driver_sessions', () => {
  it('isole les sessions livreur et les retrouve par le jeton seul', async () => {
    const c = await pool.connect();
    const [a, b, driver, s] = [randomUUID(), randomUUID(), randomUUID(), randomUUID()];
    const ctx = (agency: string, token = '') => c.query(`select set_config('app.agency_id', $1, true), set_config('app.actor_id', $1, true), set_config('app.driver_token', $2, true)`, [agency, token]);
    await c.query('BEGIN');
    try {
      for (const x of [a, b]) {
        await ctx(x);
        await c.query(`insert into app.agencies (id, name, country_code, currency_code, timezone, city, order_prefix) values ($1, 'T', 'CM', 'XAF', 'Africa/Douala', 'Douala', 'TST')`, [x]);
      }
      await ctx(a);
      await c.query(`insert into app.drivers (id, agency_id, name, phone) values ($1, $2, 'L', '+237690000099')`, [driver, a]);
      await c.query(`insert into app.driver_sessions (id, agency_id, driver_id, token_hash) values ($1, $2, $3, 'h-secret')`, [s, a, driver]);
      await ctx(b);
      expect((await c.query('select 1 from app.driver_sessions')).rowCount).toBe(0); // autre agence
      await ctx(b, 'h-autre');
      expect((await c.query('select 1 from app.driver_sessions')).rowCount).toBe(0); // mauvais jeton
      await ctx(b, 'h-secret');
      expect((await c.query('select id from app.driver_sessions')).rows).toEqual([{ id: s }]); // bon jeton, sans agence
      await c.query('SAVEPOINT s');
      await expect(c.query(`insert into app.driver_sessions (id, agency_id, driver_id, token_hash) values ($1, $2, $3, 'h2')`, [randomUUID(), a, driver])).rejects.toThrow(/row-level security/);
      await c.query('ROLLBACK TO SAVEPOINT s');
    } finally {
      await c.query('ROLLBACK');
      c.release();
    }
  });
});
