// Intégration : la RLS isole les agences (rôle koeda_app réel, base locale migrée).
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const url = process.env.TEST_DATABASE_URL;
if (!url) throw new Error('TEST_DATABASE_URL manquant : lancer `npm run db:up` et `npm run db:migrate`');

const pool = new pg.Pool({ connectionString: url, max: 2 });
afterAll(() => pool.end());

async function asAgency(client: pg.PoolClient, agencyId: string) {
  await client.query(`select set_config('app.agency_id', $1, true)`, [agencyId]);
}

const insertAgency = (client: pg.PoolClient, id: string, name: string) =>
  client.query(
    `insert into app.agencies (id, name, country_code, currency_code, timezone, city, order_prefix)
     values ($1, $2, 'CM', 'XAF', 'Africa/Douala', 'Douala', 'TST')`,
    [id, name],
  );

describe('RLS sur app.agencies', () => {
  const a = randomUUID();
  const b = randomUUID();
  let client: pg.PoolClient;

  beforeAll(async () => {
    client = await pool.connect();
  });
  afterAll(() => client.release());

  it("une agence ne lit que sa ligne et ne peut pas écrire celle d'une autre", async () => {
    await client.query('BEGIN');
    try {
      await asAgency(client, a);
      await insertAgency(client, a, 'Agence A');
      await asAgency(client, b);
      await insertAgency(client, b, 'Agence B');

      const seenByB = await client.query('select id from app.agencies');
      expect(seenByB.rows).toEqual([{ id: b }]);

      await asAgency(client, a);
      const seenByA = await client.query('select id from app.agencies');
      expect(seenByA.rows).toEqual([{ id: a }]);

      const updated = await client.query('update app.agencies set name = $1 where id = $2', ['x', b]);
      expect(updated.rowCount).toBe(0);

      await client.query('SAVEPOINT s');
      await expect(
        insertAgency(client, randomUUID(), 'Intrus'),
      ).rejects.toThrow(/row-level security/);
      await client.query('ROLLBACK TO SAVEPOINT s');
    } finally {
      await client.query('ROLLBACK');
    }
  });

  it("échoue si l'agence n'est pas fixée", async () => {
    const fresh = new pg.Client({ connectionString: url });
    await fresh.connect();
    try {
      await expect(fresh.query('select id from app.agencies')).rejects.toThrow(/app\.agency_id/);
    } finally {
      await fresh.end();
    }
  });

  it("n'a pas le droit de supprimer", async () => {
    const { rows } = await pool.query(
      `select has_table_privilege(current_user, 'app.agencies', 'DELETE') as can_delete`,
    );
    expect(rows).toEqual([{ can_delete: false }]);
  });
});
