// Intégration (lot 8) : paiements figés sauf colonnes KPay, factures en ajout seulement, accès par externalId et par code.
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { afterAll, describe, expect, it } from 'vitest';

const url = process.env.TEST_DATABASE_URL;
if (!url) throw new Error('TEST_DATABASE_URL manquant');
const pool = new pg.Pool({ connectionString: url, max: 1 });
afterAll(() => pool.end());
const NONE = '00000000-0000-0000-0000-000000000000';

describe('abonnements', () => {
  it('protège paiements, factures et parrainages', async () => {
    const c = await pool.connect();
    const [a, b, u, pay, inv] = [randomUUID(), randomUUID(), randomUUID(), randomUUID(), randomUUID()];
    const as = (agency: string, extra = '') => c.query(`select set_config('app.agency_id', $1, true), set_config('app.actor_id', $2, true)${extra}`, [agency, u]);
    const refused = async (q: string, params: unknown[]) => {
      await c.query('SAVEPOINT s');
      await expect(c.query(q, params)).rejects.toThrow(/ajout seulement|permission denied|row-level security|check constraint/);
      await c.query('ROLLBACK TO SAVEPOINT s');
    };
    await c.query('BEGIN');
    try {
      await c.query(`insert into auth."user" (id, name, email) values ($1, 'T', $2)`, [u, `${u}@koeda.test`]);
      for (const id of [a, b]) {
        await as(id);
        await c.query(`insert into app.agencies (id, name, country_code, currency_code, timezone, city, order_prefix) values ($1, 'T', 'CM', 'XAF', 'Africa/Douala', 'Douala', 'TST')`, [id]);
      }
      await as(a);
      await c.query(`insert into app.referral_codes (agency_id, code) values ($1, 'TESTAB7')`, [a]);
      await c.query(
        `insert into app.subscription_payments (id, agency_id, plan, months, amount, currency_code, method, client_request_id) values ($1, $2, 'pro', 12, 191040, 'XAF', 'mtn', $3)`,
        [pay, a, randomUUID()],
      );
      await refused('update app.subscription_payments set amount = 1 where id = $1', [pay]);
      await refused(`update app.subscription_payments set plan = 'business' where id = $1`, [pay]);
      await c.query(`update app.subscription_payments set status = 'succeeded', confirmed_at = now() where id = $1`, [pay]);
      await refused('delete from app.subscription_payments where id = $1', [pay]);
      await c.query(`insert into app.invoices (id, agency_id, payment_id, number, snapshot) values ($1, $2, $3, $4, '{}')`, [inv, a, pay, `T-${inv}`]);
      await refused(`update app.invoices set snapshot = '{"amount":1}' where id = $1`, [inv]);
      await refused('delete from app.invoices where id = $1', [inv]);

      // Autre agence : rien de visible, sauf par l'externalId du webhook et par le code de parrainage.
      await as(b);
      expect((await c.query('select 1 from app.subscription_payments where id = $1', [pay])).rowCount).toBe(0);
      expect((await c.query(`select 1 from app.referral_codes where code = 'TESTAB7'`)).rowCount).toBe(0);
      await as(NONE, `, set_config('app.kpay_payment', '${pay}', true), set_config('app.ref_code', 'TESTAB7', true)`);
      expect((await c.query('select agency_id from app.subscription_payments')).rows).toEqual([{ agency_id: a }]);
      expect((await c.query('select agency_id from app.referral_codes')).rows).toEqual([{ agency_id: a }]);
      await refused(`insert into app.referral_codes (agency_id, code) values ($1, 'OTHER77')`, [b]);
      await as(b);
      await refused(`insert into app.referrals (id, referrer_agency_id, referred_agency_id) values ($1, $2, $2)`, [randomUUID(), b]);
    } finally {
      await c.query('ROLLBACK');
      c.release();
    }
  });
});
