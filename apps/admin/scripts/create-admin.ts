// Crée un administrateur de la console : npm run admin:create -- email@domaine "Prénom Nom" super_admin|support
// Le mot de passe est demandé dans le terminal (jamais en argument). À lancer par le porteur, rôle koeda_admin_ops.
import { createInterface } from 'node:readline/promises';
import { hashPassword } from 'better-auth/crypto';
import pg from 'pg';

const [email, name, role = 'support'] = process.argv.slice(2);
if (!email || !name || !['super_admin', 'support'].includes(role)) throw new Error('Usage : npm run admin:create -- e-mail "Nom" super_admin|support');
const rl = createInterface({ input: process.stdin, output: process.stdout });
const password = await rl.question('Mot de passe (12 caractères au moins) : ');
rl.close();
if (password.length < 12) throw new Error('Mot de passe trop court');
const db = new pg.Client({ connectionString: process.env.ADMIN_DATABASE_URL });
await db.connect();
try {
  const id = crypto.randomUUID();
  await db.query('BEGIN');
  await db.query(`insert into admin."user" (id, name, email, role, two_factor_enabled) values ($1, $2, lower($3), $4, true)`, [id, name, email, role]);
  await db.query(`insert into admin.account (id, user_id, account_id, provider_id, password) values ($1, $2::uuid, $2::text, 'credential', $3)`, [crypto.randomUUID(), id, await hashPassword(password)]);
  await db.query(`insert into admin.audit_log (id, actor_name, kind, data) values ($1, 'terminal', 'admin.created', $2)`, [crypto.randomUUID(), { email, role }]);
  await db.query('COMMIT');
  console.log(`Administrateur créé : ${email} (${role})`);
} catch (error) {
  await db.query('ROLLBACK');
  throw error;
} finally {
  await db.end();
}
