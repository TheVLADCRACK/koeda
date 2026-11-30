import { statfsSync } from 'node:fs';
import os from 'node:os';
import { PgBoss } from 'pg-boss';
import pg from 'pg';
import { z } from 'zod';

// Worker Koeda (docs/TECHNICAL.md) : tâches planifiées pg-boss, rôle koeda_worker aux droits ciblés
// (manual/83_worker.sql). Il ne voit ni montants ni données d'agence ; la relecture des paiements passe par l'API.

const env = z
  .object({
    WORKER_DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    WORKER_SECRET: z.string().min(32),
    APP_INTERNAL_URL: z.url(),
  })
  .parse(process.env);

const TZ = 'Africa/Douala';
const log = (level: 'info' | 'warn' | 'error', message: string, data: object = {}) => {
  console[level](JSON.stringify({ level, at: new Date().toISOString(), message, ...data }));
  // Journaux de la console (C-35), sans donnée personnelle.
  const line = `${message}${Object.keys(data).length ? ' ' + Object.entries(data).map(([k, v]) => `${k}=${String(v)}`).join(' ') : ''}`.slice(0, 300);
  void pool.query(`insert into ops.app_logs (level, service, message) values ($1, 'worker', $2)`, [level, line]).catch(() => undefined); // le journal ne doit jamais arrêter le worker
};
const pool = new pg.Pool({ connectionString: env.WORKER_DATABASE_URL, max: 2 });

/** Paiements en attente (ou un seul) relus chez le prestataire par l'application : 200 au plus par passage. */
async function recheckPayments(paymentId: string | null) {
  const ids = paymentId
    ? [paymentId]
    : (await pool.query<{ id: string }>(`select id from app.subscription_payments where status = 'pending' and created_at < now() - interval '1 minute' and created_at > now() - interval '30 days' order by created_at limit 200`)).rows.map((r) => r.id);
  let failed = 0;
  for (const id of ids) {
    const res = await fetch(`${env.APP_INTERNAL_URL}/api/internal/payments/${id}/recheck`, { method: 'POST', headers: { authorization: `Bearer ${env.WORKER_SECRET}` }, signal: AbortSignal.timeout(20_000) }).catch((e: Error) => e);
    if (res instanceof Error || !res.ok) failed += 1;
  }
  if (ids.length) log(failed ? 'warn' : 'info', 'relecture des paiements', { count: ids.length, failed });
  if (failed && failed === ids.length) throw new Error('Application injoignable'); // pg-boss réessaiera
}

/** Suppressions d'agence arrivées à échéance (7 jours après le code) : une transaction par agence. */
async function executeDeletions() {
  const due = (await pool.query<{ id: string }>(`select id from admin.deletion_requests where status = 'scheduled' and execute_at <= now()`)).rows;
  for (const { id } of due) {
    const { rows } = await pool.query<{ r: string }>('select admin.execute_deletion($1) as r', [id]);
    log('info', 'suppression d’agence', { request: id, result: rows[0]?.r });
  }
}

/** Un test par service et par minute (C-18), cumulé par jour ; un service non branché n'est pas mesuré. */
async function check(service: string, test: () => Promise<string | null>) {
  let ok = false;
  let note: string | null = null;
  try {
    note = await test();
    ok = true;
  } catch (e) {
    note = (e as Error).message.slice(0, 120);
  }
  await pool.query(
    `insert into ops.health_checks (service, day, ok, total, last_ok, last_note, last_at) values ($1, (now() at time zone 'Africa/Douala')::date, $2, 1, $3, $4, now())
     on conflict (service, day) do update set ok = health_checks.ok + excluded.ok, total = health_checks.total + 1, last_ok = excluded.last_ok, last_note = excluded.last_note, last_at = now()`,
    [service, ok ? 1 : 0, ok, note],
  );
}

async function monitor() {
  const app = async (path: string) => {
    const t = Date.now();
    const res = await fetch(`${env.APP_INTERNAL_URL}${path}`, { signal: AbortSignal.timeout(10_000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return `${Date.now() - t} ms`;
  };
  await check('database', async () => {
    const t = Date.now();
    await pool.query('select 1');
    return `${Date.now() - t} ms`;
  });
  await check('auth', () => app('/api/auth/ok'));
  await check('payments', async () => {
    const { rows } = await pool.query<{ down: boolean }>(`select coalesce(kpay_down_until > now(), false) as down from ops.payment_routing where id = 1`);
    if (rows[0]?.down) throw new Error('KPay en panne · SasPay en relais');
    return null;
  });
  await check('worker', async () => null);
  // Charge du serveur : processeur (charge moyenne sur 1 min), mémoire, disque.
  const cores = os.cpus().length;
  const fs = statfsSync('/');
  const pct = (n: number) => Math.max(0, Math.min(100, Math.round(n * 100)));
  await pool.query(`insert into ops.host_metrics (at, cpu, memory, disk, cores, memory_gb) values (date_trunc('minute', now()), $1, $2, $3, $4, $5) on conflict (at) do nothing`, [
    pct(os.loadavg()[0]! / cores),
    pct(1 - os.freemem() / os.totalmem()),
    pct(1 - fs.bavail / fs.blocks),
    cores,
    Math.round(os.totalmem() / 1024 ** 3),
  ]);
}

/** Mesures gardées 30 jours. */
async function purge() {
  await pool.query(`delete from ops.health_checks where day < current_date - 31`);
  await pool.query(`delete from ops.host_metrics where at < now() - interval '30 days'`);
  await pool.query(`delete from ops.route_stats where hour < now() - interval '30 days'`);
  await pool.query(`delete from ops.app_logs where at < now() - interval '30 days'`);
}

const boss = new PgBoss({ connectionString: env.WORKER_DATABASE_URL, max: 2 });
boss.on('error', (e) => log('error', 'pg-boss', { message: e.message }));
await boss.start();
// Pilotage technique (C-34) : la console lit l'état des tâches (schéma pgboss, propriété du worker).
await pool.query('GRANT USAGE ON SCHEMA pgboss TO koeda_admin_ops; GRANT SELECT ON pgboss.job, pgboss.schedule TO koeda_admin_ops');

const JOBS = {
  'payments.recheck': { cron: '*/2 * * * *', run: (data: { paymentId?: string | null }) => recheckPayments(data?.paymentId ?? null) },
  'deletions.execute': { cron: '0 3 * * *', run: () => executeDeletions() },
  'monitor.tick': { cron: '* * * * *', run: () => monitor() },
  'monitor.purge': { cron: '30 4 * * *', run: () => purge() },
} as const;

for (const [name, job] of Object.entries(JOBS)) {
  await boss.createQueue(name, { policy: 'singleton', retryLimit: 3, retryDelay: 60 });
  await boss.schedule(name, job.cron, {}, { tz: TZ });
  await boss.work<{ paymentId?: string | null }>(name, async ([j]) => job.run(j?.data ?? {}));
}

// Demandes de la console (« Vérifier maintenant », « Relire », « Lancer », « Tout abandonner ») : NOTIFY koeda_jobs.
const listener = new pg.Client({ connectionString: env.WORKER_DATABASE_URL });
await listener.connect();
await listener.query('LISTEN koeda_jobs');
listener.on('notification', (n) => {
  let body: unknown = null;
  try {
    body = JSON.parse(n.payload ?? '');
  } catch {
    return log('warn', 'demande illisible ignorée');
  }
  const msg = z
    .union([z.object({ job: z.literal('payments.recheck'), paymentId: z.uuid().nullable() }), z.object({ job: z.enum(['deletions.execute', 'monitor.purge', 'monitor.tick', 'failed.clear']) })])
    .safeParse(body);
  if (!msg.success) return log('warn', 'demande inconnue ignorée');
  const done = (e: Error) => log('error', 'demande de la console', { message: e.message });
  if (msg.data.job === 'failed.clear') void pool.query(`delete from pgboss.job where state = 'failed'`).then((r) => log('info', 'travaux en échec abandonnés', { count: r.rowCount }), done);
  else void boss.send(msg.data.job, 'paymentId' in msg.data ? { paymentId: msg.data.paymentId } : {}).catch(done);
});
listener.on('error', (e) => {
  log('error', 'écoute koeda_jobs perdue', { message: e.message });
  process.exit(1); // relancé par le superviseur (Coolify)
});

log('info', 'worker démarré', { jobs: Object.keys(JOBS) });

for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.once(signal, async () => {
    await boss.stop({ graceful: true, timeout: 20_000 });
    await listener.end();
    await pool.end();
    process.exit(0);
  });
}
