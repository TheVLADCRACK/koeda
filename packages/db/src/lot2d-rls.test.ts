// Intégration : la liste noire est isolée par agence ; un rappel n'est visible que par son auteur.
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { afterAll, describe, expect, it } from 'vitest';

const url = process.env.TEST_DATABASE_URL;
if (!url) throw new Error('TEST_DATABASE_URL manquant');
const pool = new pg.Pool({ connectionString: url, max: 1 });
afterAll(() => pool.end());

describe('RLS sur app.customer_flags et app.reminders', () => {
  it('isole les agences et les utilisateurs', async () => {
    const c = await pool.connect();
    const set = (agency: string, actor: string) =>
      c.query(`select set_config('app.agency_id', $1, true), set_config('app.actor_id', $2, true)`, [agency, actor]);
    const [a, b, ua, ua2, ub, partner, order] = [randomUUID(), randomUUID(), randomUUID(), randomUUID(), randomUUID(), randomUUID(), randomUUID()];
    await c.query('BEGIN');
    try {
      for (const u of [ua, ua2, ub]) await c.query(`insert into auth."user" (id, name, email) values ($1, 'T', $2)`, [u, `${u}@koeda.test`]);
      for (const [agency, u] of [[a, ua], [b, ub]] as const) {
        await set(agency, u);
        await c.query(
          `insert into app.agencies (id, name, country_code, currency_code, timezone, city, order_prefix)
           values ($1, 'Test', 'CM', 'XAF', 'Africa/Douala', 'Douala', 'TST')`,
          [agency],
        );
      }

      await set(a, ua);
      await c.query(`insert into app.partners (id, agency_id, display_name, phone, whatsapp) values ($1, $2, 'P', '+237690000000', '+237690000000')`, [partner, a]);
      await c.query(
        `insert into app.orders (id, agency_id, number, partner_id, amount_to_collect, fee, place, customer_phone, origin, client_request_id)
         values ($1, $2, 1, $3, 1000, 500, 'Akwa', '+237690000001', 'form', $4)`,
        [order, a, partner, randomUUID()],
      );
      await c.query(`insert into app.customer_flags (id, agency_id, phone, reason) values ($1, $2, '+237690000001', 'Ne paie jamais')`, [randomUUID(), a]);
      await c.query(`insert into app.reminders (id, agency_id, order_id, user_id, due_at) values ($1, $2, $3, $4, now())`, [randomUUID(), a, order, ua]);

      // Un rappel au nom d'un collègue est refusé.
      await c.query('SAVEPOINT s');
      await expect(
        c.query(`insert into app.reminders (id, agency_id, order_id, user_id, due_at) values ($1, $2, $3, $4, now())`, [randomUUID(), a, order, ua2]),
      ).rejects.toThrow(/row-level security/);
      await c.query('ROLLBACK TO SAVEPOINT s');

      // Même agence, autre utilisateur : voit la liste noire, pas le rappel.
      await set(a, ua2);
      expect((await c.query('select count(*)::int n from app.customer_flags')).rows[0].n).toBe(1);
      expect((await c.query('select count(*)::int n from app.reminders')).rows[0].n).toBe(0);
      expect((await c.query('delete from app.reminders')).rowCount).toBe(0);

      // Autre agence : ne voit rien.
      await set(b, ub);
      expect((await c.query('select count(*)::int n from app.customer_flags')).rows[0].n).toBe(0);
      expect((await c.query('select count(*)::int n from app.reminders')).rows[0].n).toBe(0);
      expect((await c.query('delete from app.customer_flags')).rowCount).toBe(0);
    } finally {
      await c.query('ROLLBACK');
      c.release();
    }
  });
});
