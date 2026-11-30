import { schema } from '@koeda/db';
import { sql } from 'drizzle-orm';
import { getDb } from './db';

// Monitoring (C-18) : durée de chaque requête de l'API cumulée en mémoire, écrite une fois par minute
// (une ligne par heure et par route). Aucune donnée de la requête n'est gardée, seulement le motif de la route.

/** Bornes hautes des cases de l'histogramme, en ms (la dernière case prend le reste). */
export const BUCKETS = [25, 50, 100, 200, 300, 500, 750, 1000, 2000, 5000];
type Acc = { count: number; errors: number; buckets: number[] };
let acc = new Map<string, Acc>();
let timer: ReturnType<typeof setInterval> | undefined;

/** Route sans identifiants (« GET /orders/:id »), pour regrouper. */
export const routeKey = (method: string, path: string) => `${method} ${path.replace(/^\/api/, '').replace(/[0-9a-f]{8}-[0-9a-f-]{27,}/gi, ':id').replace(/\/\d+(?=\/|$)/g, '/:n')}`;

type Log = { at: Date; level: 'info' | 'warn' | 'error'; service: string; requestId: string | null; message: string };
let logs: Log[] = [];

/**
 * Journaux (C-35) : écritures (POST, PATCH, PUT, DELETE), requêtes lentes (> 2 s) et erreurs serveur.
 * Les lectures rapides ne sont pas journalisées (serveur léger). Chemin seulement, jamais de corps ni de paramètres.
 */
export function logRequest(method: string, path: string, status: number, ms: number, requestId: string | undefined) {
  const level = status >= 500 ? 'error' : ms > 2000 ? 'warn' : method === 'GET' || method === 'HEAD' ? null : 'info';
  if (!level || logs.length > 5000) return;
  logs.push({ at: new Date(), level, service: 'api', requestId: requestId ?? null, message: `${method} ${path.replace(/^\/api/, '').slice(0, 160)} ${status} ${Math.round(ms)}ms` });
  timer ??= setInterval(() => void flush(), 60_000);
  logTimer ??= setInterval(() => void flushLogs(), 10_000);
}
let logTimer: ReturnType<typeof setInterval> | undefined;

async function flushLogs() {
  if (!logs.length) return;
  const batch = logs;
  logs = [];
  try {
    await getDb().db.insert(schema.appLogs).values(batch);
  } catch (e) {
    console.warn(JSON.stringify({ level: 'warn', message: 'journaux non enregistrés', error: (e as Error).message.slice(0, 200) }));
  }
}

export function recordRequest(method: string, path: string, ms: number, error: boolean) {
  const key = routeKey(method, path);
  const a = acc.get(key) ?? { count: 0, errors: 0, buckets: Array(BUCKETS.length + 1).fill(0) as number[] };
  a.count += 1;
  if (error) a.errors += 1;
  const i = BUCKETS.findIndex((b) => ms <= b);
  a.buckets[i === -1 ? BUCKETS.length : i]! += 1;
  acc.set(key, a);
  timer ??= setInterval(() => void flush(), 60_000);
}

async function flush() {
  if (!acc.size) return;
  const batch = acc;
  acc = new Map();
  const hour = new Date();
  hour.setMinutes(0, 0, 0);
  const r = schema.routeStats;
  try {
    await getDb()
      .db.insert(r)
      .values([...batch].map(([route, a]) => ({ hour, route: route.slice(0, 120), ...a })))
      .onConflictDoUpdate({
        target: [r.hour, r.route],
        set: { count: sql`${r.count} + excluded.count`, errors: sql`${r.errors} + excluded.errors`, buckets: sql`ops.add_buckets(${r.buckets}, excluded.buckets)` },
      });
  } catch (e) {
    console.warn(JSON.stringify({ level: 'warn', message: 'durées des routes non enregistrées', error: (e as Error).message.slice(0, 200) }));
  }
}
