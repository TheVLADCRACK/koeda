// Intégration (lot 9) : un partenaire ne voit que SES lignes, agence par agence (RLS app.partner_id).
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { afterAll, describe, expect, it } from 'vitest';

const url = process.env.TEST_DATABASE_URL;
if (!url) throw new Error('TEST_DATABASE_URL manquant');
const pool = new pg.Pool({ connectionString: url, max: 1 });
afterAll(() => pool.end());

describe('espace partenaire', () => {
  it('isole un partenaire relié à deux agences', async () => {
    const c = await pool.connect();
    const [x, y, u, staff, pa, pb, py, dA, dB, oA, oB, oY] = Array.from({ length: 12 }, () => randomUUID()) as string[] as [string, string, string, string, string, string, string, string, string, string, string, string];
    const as = (agency: string, actor: string, partner = '') =>
      c.query(`select set_config('app.agency_id', $1, true), set_config('app.actor_id', $2, true), set_config('app.partner_id', $3, true)`, [agency, actor, partner]);
    const count = async (q: string, params: unknown[] = []) => (await c.query(q, params)).rowCount;
    await c.query('BEGIN');
    try {
      for (const [id, email] of [[u, 'p'], [staff, 's']] as const) await c.query(`insert into auth."user" (id, name, email) values ($1, 'T', $2)`, [id, `${email}-${id}@koeda.test`]);
      for (const [agency, partners] of [[x, [pa, pb]], [y, [py]]] as const) {
        await as(agency, staff);
        await c.query(`insert into app.agencies (id, name, country_code, currency_code, timezone, city, order_prefix) values ($1, 'T', 'CM', 'XAF', 'Africa/Douala', 'Douala', 'TST')`, [agency]);
        for (const p of partners) await c.query(`insert into app.partners (id, agency_id, display_name, phone, whatsapp) values ($1, $2, $3, '+237690000000', '+237690000000')`, [p, agency, `P-${p}`]);
      }
      await as(x, staff);
      await c.query(`insert into app.drivers (id, agency_id, name, phone) values ($1, $3, 'Paul A', '+237690000011'), ($2, $3, 'Aïcha B', '+237690000012')`, [dA, dB, x]);
      const order = (id: string, agency: string, partner: string, driver: string | null, n: number) =>
        c.query(
          `insert into app.orders (id, agency_id, number, partner_id, driver_id, status, amount_to_collect, fee, place, customer_phone, origin, client_request_id) values ($1, $2, $3, $4, $5, 'in_progress', 1000, 500, 'Akwa', '+237690000099', 'form', $6)`,
          [id, agency, n, partner, driver, randomUUID()],
        );
      await order(oA, x, pa, dA, 1);
      await order(oB, x, pb, dB, 2);
      await c.query(`insert into app.order_items (id, agency_id, order_id, label, quantity, position) values ($1, $2, $3, 'B', 1, 0)`, [randomUUID(), x, oB]);
      await c.query(`insert into app.partner_links (id, agency_id, partner_id, user_id) values ($1, $2, $3, $4)`, [randomUUID(), x, pa, u]);
      await as(y, staff);
      await order(oY, y, py, null, 1);
      await c.query(`insert into app.partner_links (id, agency_id, partner_id, user_id) values ($1, $2, $3, $4)`, [randomUUID(), y, py, u]);

      // Ses deux agences retrouvées par son compte.
      await as('00000000-0000-0000-0000-000000000000', u);
      expect(await count('select 1 from app.partner_links where user_id = $1', [u])).toBe(2);

      // Agence X, partenaire A : sa commande, son livreur, rien d'autre.
      await as(x, u, pa);
      expect((await c.query('select id from app.orders')).rows).toEqual([{ id: oA }]);
      expect((await c.query('select id from app.drivers')).rows).toEqual([{ id: dA }]);
      expect(await count('select 1 from app.order_items')).toBe(0);
      expect(await count('select 1 from app.partners')).toBe(1);
      for (const t of ['zones', 'members', 'cash_handovers', 'customer_flags', 'invitations', 'subscriptions']) expect(await count(`select 1 from app.${t}`)).toBe(0);
      await c.query('SAVEPOINT s');
      await expect(order(randomUUID(), x, pb, null, 3)).rejects.toThrow(/row-level security/);
      await c.query('ROLLBACK TO SAVEPOINT s');

      // Support (29/11) : ses conversations seulement, jamais celles de l'équipe ni d'un autre partenaire.
      await as(x, staff);
      const conv = (id: string, partner: string | null) => c.query(`insert into app.support_conversations (id, agency_id, subject, partner_id) values ($1, $2, 'S', $3)`, [id, x, partner]);
      const [sTeam, sA, sB] = [randomUUID(), randomUUID(), randomUUID()];
      await conv(sTeam, null);
      await conv(sB, pb);
      await as(x, u, pa);
      await conv(sA, pa);
      await c.query(`insert into app.support_messages (id, agency_id, conversation_id, author, author_name, body) values ($1, $2, $3, 'agency', 'P', 'Bonjour')`, [randomUUID(), x, sA]);
      expect((await c.query('select id from app.support_conversations')).rows).toEqual([{ id: sA }]);
      expect(await count('select 1 from app.support_messages')).toBe(1);
      await c.query('SAVEPOINT t');
      await expect(conv(randomUUID(), null)).rejects.toThrow(/row-level security/);
      await c.query('ROLLBACK TO SAVEPOINT t');

      // Agence Y, même compte : seulement la commande de sa fiche Y.
      await as(y, u, py);
      expect((await c.query('select id from app.orders')).rows).toEqual([{ id: oY }]);
      // Mauvaise association agence/fiche : rien.
      await as(y, u, pa);
      expect(await count('select 1 from app.orders')).toBe(0);
    } finally {
      await c.query('ROLLBACK');
      c.release();
    }
  });
});
