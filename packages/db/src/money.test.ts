// Intégration : les mouvements d'argent ne se modifient ni ne se suppriment ; la décision d'un écart ne se prend qu'une fois.
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { afterAll, describe, expect, it } from 'vitest';

const url = process.env.TEST_DATABASE_URL;
if (!url) throw new Error('TEST_DATABASE_URL manquant');
const pool = new pg.Pool({ connectionString: url, max: 1 });
afterAll(() => pool.end());

describe('argent en ajout seulement', () => {
  it('refuse toute modification des versements et reversements, et une seconde décision', async () => {
    const c = await pool.connect();
    const [a, u, driver, partner, h, tr, disc] = [randomUUID(), randomUUID(), randomUUID(), randomUUID(), randomUUID(), randomUUID(), randomUUID()];
    const refused = async (q: string, params: unknown[]) => {
      await c.query('SAVEPOINT s');
      await expect(c.query(q, params)).rejects.toThrow(/ajout seulement|permission denied|une seule fois/);
      await c.query('ROLLBACK TO SAVEPOINT s');
    };
    await c.query('BEGIN');
    try {
      await c.query(`insert into auth."user" (id, name, email) values ($1, 'T', $2)`, [u, `${u}@koeda.test`]);
      await c.query(`select set_config('app.agency_id', $1, true), set_config('app.actor_id', $2, true)`, [a, u]);
      await c.query(
        `insert into app.agencies (id, name, country_code, currency_code, timezone, city, order_prefix) values ($1, 'Test', 'CM', 'XAF', 'Africa/Douala', 'Douala', 'TST')`,
        [a],
      );
      await c.query(`insert into app.drivers (id, agency_id, name, phone) values ($1, $2, 'L', '+237690000002')`, [driver, a]);
      await c.query(`insert into app.partners (id, agency_id, display_name, phone, whatsapp) values ($1, $2, 'P', '+237690000000', '+237690000000')`, [partner, a]);
      await c.query(`insert into app.cash_handovers (id, agency_id, driver_id, amount, number, client_request_id) values ($1, $2, $3, 50000, 1, $4)`, [h, a, driver, randomUUID()]);
      // Reçu de versement : un numéro ne sert qu'une fois par agence.
      await c.query('SAVEPOINT n');
      await expect(c.query(`insert into app.cash_handovers (id, agency_id, driver_id, amount, number, client_request_id) values ($1, $2, $3, 100, 1, $4)`, [randomUUID(), a, driver, randomUUID()])).rejects.toThrow(/cash_handovers_number/);
      await c.query('ROLLBACK TO SAVEPOINT n');
      await c.query(
        `insert into app.partner_transfers (id, agency_id, partner_id, kind, amount, method, receipt_number, client_request_id) values ($1, $2, $3, 'payout', 135500, 'cash', 1, $4)`,
        [tr, a, partner, randomUUID()],
      );
      await c.query(`insert into app.cash_discrepancies (id, agency_id, driver_id, amount, reason) values ($1, $2, $3, 2000, 'Manque')`, [disc, a, driver]);

      await refused('update app.cash_handovers set amount = 1 where id = $1', [h]);
      await refused('delete from app.cash_handovers where id = $1', [h]);
      await refused('update app.partner_transfers set amount = 1 where id = $1', [tr]);
      await refused('update app.cash_discrepancies set amount = 1 where id = $1', [disc]);

      const product = randomUUID();
      await c.query(`insert into app.products (id, agency_id, partner_id, name) values ($1, $2, $3, 'Powerbank')`, [product, a, partner]);
      const mv = randomUUID();
      await c.query(`insert into app.stock_movements (id, agency_id, product_id, kind, depot_delta) values ($1, $2, $3, 'receipt', 10)`, [mv, a, product]);
      await refused('update app.stock_movements set depot_delta = 100 where id = $1', [mv]);
      await refused('delete from app.stock_movements where id = $1', [mv]);

      const log = randomUUID();
      await c.query(`insert into app.activity_log (id, agency_id, actor_id, kind) values ($1, $2, $3, 'test')`, [log, a, u]);
      await refused('delete from app.activity_log where id = $1', [log]);
      await refused(`update app.activity_log set kind = 'x' where id = $1`, [log]);

      await c.query(`update app.cash_discrepancies set decision = 'loss', decided_by = $2, decided_at = now() where id = $1`, [disc, u]);
      await refused(`update app.cash_discrepancies set decision = 'carry_over' where id = $1`, [disc]);
    } finally {
      await c.query('ROLLBACK');
      c.release();
    }
  });
});
