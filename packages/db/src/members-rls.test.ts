// Intégration : un utilisateur retrouve son agence ; une agence ne voit ni les membres ni les réponses d'une autre.
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { afterAll, describe, expect, it } from 'vitest';

const url = process.env.TEST_DATABASE_URL;
if (!url) throw new Error('TEST_DATABASE_URL manquant');
const pool = new pg.Pool({ connectionString: url, max: 1 });
afterAll(() => pool.end());

const NIL = '00000000-0000-0000-0000-000000000000';

describe('RLS sur app.members et app.onboarding_answers', () => {
  it('isole les agences et laisse un utilisateur voir sa propre adhésion', async () => {
    const c = await pool.connect();
    const set = (agency: string, actor: string) =>
      c.query(`select set_config('app.agency_id', $1, true), set_config('app.actor_id', $2, true)`, [agency, actor]);
    const [a, b, ua, ub] = [randomUUID(), randomUUID(), randomUUID(), randomUUID()];
    await c.query('BEGIN');
    try {
      for (const [agency, u] of [[a, ua], [b, ub]] as const) {
        await set(agency, u);
        await c.query(
          `insert into auth."user" (id, name, email) values ($1, 'T', $2)`, // auth.* sans RLS : données de test
          [u, `${u}@koeda.test`],
        );
        await c.query(
          `insert into app.agencies (id, name, country_code, currency_code, timezone, city, order_prefix)
           values ($1, 'Test', 'CM', 'XAF', 'Africa/Douala', 'Douala', 'TST')`,
          [agency],
        );
        await c.query('insert into app.members (id, agency_id, user_id, is_owner) values ($1, $2, $3, true)', [
          randomUUID(),
          agency,
          u,
        ]);
      }

      await set(NIL, ua); // avant de connaître l'agence : seule sa propre adhésion
      expect((await c.query('select agency_id from app.members')).rows).toEqual([{ agency_id: a }]);

      await set(a, ua);
      expect((await c.query('select user_id from app.members')).rows).toEqual([{ user_id: ua }]);
      expect((await c.query('select id from app.agencies')).rows).toEqual([{ id: a }]);

      await c.query('SAVEPOINT s');
      await expect(
        c.query('insert into app.members (id, agency_id, user_id) values ($1, $2, $3)', [randomUUID(), b, ua]),
      ).rejects.toThrow(/row-level security|duplicate key/);
      await c.query('ROLLBACK TO SAVEPOINT s');

      const q = (await c.query(`select id from ref.onboarding_questions where key = 'stock'`)).rows[0].id;
      await set(b, ub);
      await c.query(`insert into app.onboarding_answers (agency_id, question_id, option_key) values ($1, $2, 'yes')`, [b, q]);
      await set(a, ua);
      expect((await c.query('select * from app.onboarding_answers')).rowCount).toBe(0);

      // Le propriétaire ne peut pas être retiré, même par sa propre agence.
      expect((await c.query('delete from app.members where agency_id = $1', [a])).rowCount).toBe(0);

      // Invitation de l'agence B : invisible pour A, visible avec le bon jeton seulement.
      await set(b, ub);
      await c.query(
        `insert into app.invitations (id, agency_id, email, first_name, last_name, phone, role_label, token_hash, expires_at)
         values ($1, $2, 'x@koeda.test', 'X', 'Y', '+237677123456', 'closer', 'empreinte-b', now() + interval '7 days')`,
        [randomUUID(), b],
      );
      await set(a, ua);
      expect((await c.query('select id from app.invitations')).rowCount).toBe(0);

      // Tables du lot 2a : un partenaire et une zone de B restent invisibles pour A.
      await set(b, ub);
      await c.query(
        `insert into app.partners (id, agency_id, display_name, phone, whatsapp) values ($1, $2, 'P', '+237677123456', '+237677123456')`,
        [randomUUID(), b],
      );
      await c.query(`insert into app.zones (id, agency_id, name, fee) values ($1, $2, 'Z', 1000)`, [randomUUID(), b]);
      await set(a, ua);
      expect((await c.query('select id from app.partners')).rowCount).toBe(0);
      expect((await c.query('select id from app.zones')).rowCount).toBe(0);
      await set(NIL, ua);
      await c.query(`select set_config('app.invite_token', 'mauvaise', true)`);
      expect((await c.query('select id from app.invitations')).rowCount).toBe(0);
      await c.query(`select set_config('app.invite_token', 'empreinte-b', true)`);
      expect((await c.query('select id from app.invitations')).rowCount).toBe(1);
    } finally {
      await c.query('ROLLBACK');
      c.release();
    }
  });
});
