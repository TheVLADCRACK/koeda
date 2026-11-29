// Intégration (lot 5c) : chacun ne voit, ne lit et ne supprime que SES notifications ; on peut en créer pour un collègue.
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { afterAll, describe, expect, it } from 'vitest';

const url = process.env.TEST_DATABASE_URL;
if (!url) throw new Error('TEST_DATABASE_URL manquant');
const pool = new pg.Pool({ connectionString: url, max: 1 });
afterAll(() => pool.end());

describe('notifications', () => {
  it('isole les notifications par utilisateur dans une même agence', async () => {
    const c = await pool.connect();
    const [a, u1, u2, n1] = [randomUUID(), randomUUID(), randomUUID(), randomUUID()];
    const as = (user: string) => c.query(`select set_config('app.agency_id', $1, true), set_config('app.actor_id', $2, true)`, [a, user]);
    await c.query('BEGIN');
    try {
      for (const u of [u1, u2]) await c.query(`insert into auth."user" (id, name, email) values ($1, 'T', $2)`, [u, `${u}@koeda.test`]);
      await as(u1);
      await c.query(`insert into app.agencies (id, name, country_code, currency_code, timezone, city, order_prefix) values ($1, 'T', 'CM', 'XAF', 'Africa/Douala', 'Douala', 'TST')`, [a]);
      // u1 crée une notification pour u2 (collègue) : autorisé.
      await c.query(`insert into app.notifications (id, agency_id, user_id, kind, link) values ($1, $2, $3, 'cash_gap', '/cash')`, [n1, a, u2]);
      expect((await c.query('select 1 from app.notifications')).rowCount).toBe(0); // u1 ne la voit pas
      expect((await c.query(`update app.notifications set read_at = now() where id = $1`, [n1])).rowCount).toBe(0);
      expect((await c.query(`delete from app.notifications where id = $1`, [n1])).rowCount).toBe(0);
      await as(u2);
      expect((await c.query('select id from app.notifications')).rows).toEqual([{ id: n1 }]);
      await c.query('SAVEPOINT s');
      await expect(c.query(`insert into app.notifications (id, agency_id, user_id, kind, link) values ($1, $2, $3, 'x', 'https://evil.example')`, [randomUUID(), a, u1])).rejects.toThrow(/notifications_link/);
      await c.query('ROLLBACK TO SAVEPOINT s');
    } finally {
      await c.query('ROLLBACK');
      c.release();
    }
  });
});
