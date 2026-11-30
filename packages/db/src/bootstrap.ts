// Production (service « migrate », une fois par déploiement) : crée les rôles koeda_* et la base « koeda » s'ils manquent,
// avec les mots de passe de l'environnement, puis rend la main à migrate.ts (rôle koeda_owner). Idempotent.
// Seul ce service reçoit POSTGRES_ADMIN_URL (super-utilisateur de la base Coolify) ; les applications ne l'ont jamais.
import pg from 'pg';

const admin = process.env.POSTGRES_ADMIN_URL;
if (!admin) throw new Error('POSTGRES_ADMIN_URL manquant');
const roles = {
  koeda_owner: { pw: process.env.KOEDA_OWNER_PASSWORD, extra: 'NOCREATEROLE' },
  koeda_app: { pw: process.env.KOEDA_APP_PASSWORD, extra: 'NOCREATEROLE NOCREATEDB' },
  koeda_worker: { pw: process.env.KOEDA_WORKER_PASSWORD, extra: 'NOCREATEROLE NOCREATEDB' },
  koeda_admin_ops: { pw: process.env.KOEDA_ADMIN_PASSWORD, extra: 'NOCREATEROLE NOCREATEDB' },
};
for (const [name, r] of Object.entries(roles)) if (!r.pw || r.pw.length < 24) throw new Error(`Mot de passe de ${name} manquant ou trop court (24 caractères au moins)`);

const client = new pg.Client({ connectionString: admin });
await client.connect();
try {
  for (const [name, r] of Object.entries(roles)) {
    const { rowCount } = await client.query('select 1 from pg_roles where rolname = $1', [name]);
    // Identifiant fixe (liste ci-dessus) ; le mot de passe passe par format(%L), jamais concaténé tel quel.
    const verb = rowCount ? 'ALTER' : 'CREATE';
    const { rows } = await client.query<{ sql: string }>(`select format('${verb} ROLE %I LOGIN PASSWORD %L NOSUPERUSER NOBYPASSRLS ${r.extra}', $1::text, $2::text) as sql`, [name, r.pw]);
    await client.query(rows[0]!.sql);
  }
  const { rowCount } = await client.query(`select 1 from pg_database where datname = 'koeda'`);
  if (!rowCount) await client.query('CREATE DATABASE koeda OWNER koeda_owner');
  await client.query('REVOKE ALL ON DATABASE koeda FROM PUBLIC');
  await client.query('GRANT CONNECT ON DATABASE koeda TO koeda_app, koeda_worker, koeda_admin_ops');
  console.log('rôles et base prêts');
} finally {
  await client.end();
}
