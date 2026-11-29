import { getDb } from './db';

export const MAX_FAILURES = 5;
const LOCK = "interval '15 minutes'";

type Kind = 'email' | 'phone';
// Numéro de livreur : pas de clé IP (plusieurs livreurs et l'équipe partagent souvent le même réseau).
const keys = (id: string, ip: string, kind: Kind) => (kind === 'email' ? [`email:${id.toLowerCase()}`, `ip:${ip}`] : [`phone:${id}`]);

/** Date de fin de blocage si le compte ou l'adresse IP est bloqué (CDC § 7.1). */
export async function lockedUntil(email: string, ip: string, kind: Kind = 'email'): Promise<Date | null> {
  const { rows } = await getDb().pool.query<{ until: Date | null }>(
    'select max(locked_until) as until from auth.login_failures where key = any($1) and locked_until > now()',
    [keys(email, ip, kind)],
  );
  return rows[0]?.until ?? null;
}

/**
 * Compte un échec pour le compte et pour l'adresse IP. Au 5e échec en 15 minutes, bloque 15 minutes.
 * Renvoie le nombre d'essais restants pour ce compte (0 = bloqué).
 */
export async function recordFailure(email: string, ip: string, kind: Kind = 'email'): Promise<number> {
  const next = `case when f.updated_at < now() - ${LOCK} then 1 else f.failures + 1 end`;
  const { rows } = await getDb().pool.query<{ key: string; failures: number; locked: boolean }>(
    `insert into auth.login_failures as f (key, failures, updated_at)
       select k, 1, now() from unnest($1::text[]) as k
     on conflict (key) do update set
       locked_until = case when ${next} >= ${MAX_FAILURES} then now() + ${LOCK} else f.locked_until end,
       failures = case when ${next} >= ${MAX_FAILURES} then 0 else ${next} end,
       updated_at = now()
     returning key, failures, locked_until > now() as locked`,
    [keys(email, ip, kind)],
  );
  const own = rows.find((r) => r.key.startsWith(`${kind}:`));
  if (!own || own.locked) return 0;
  return MAX_FAILURES - own.failures;
}

/** Après une connexion réussie, remet à zéro le compteur du compte (pas celui de l'adresse IP, partagée). */
export async function clearFailures(email: string, kind: Kind = 'email'): Promise<void> {
  await getDb().pool.query('delete from auth.login_failures where key = $1 and locked_until is null', [keys(email, '', kind)[0]]);
}
