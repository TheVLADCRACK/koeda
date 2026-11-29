import { sql } from 'drizzle-orm';
import { listen, type Tx } from '@koeda/db';
import { env } from './env';

const CHANNEL = 'koeda_events';

/** Événement minimal (docs/TECHNICAL.md § 6) : identifiants et statut ; le détail est relu par l'API, qui applique les droits. */
export type LiveEvent =
  | { kind: 'order'; id: string; number: string; status: string; event: string; actor: string | null; partner: string | null; fromPartner?: boolean }
  | { kind: 'money'; event: string; actor: string | null }
  | { kind: 'billing'; event: string; actor: string | null }
  | { kind: 'support'; event: string; actor: string | null };

type Hub = { subscribers: Map<string, Set<(e: LiveEvent) => void>>; started: boolean };
// Un seul écouteur par processus, conservé entre deux rechargements en développement.
const hub: Hub = ((globalThis as { koedaHub?: Hub }).koedaHub ??= { subscribers: new Map(), started: false });

function start() {
  if (hub.started) return;
  hub.started = true;
  listen(env().DATABASE_URL, CHANNEL, (payload) => {
    try {
      const { agencyId, ...event } = JSON.parse(payload) as LiveEvent & { agencyId: string };
      hub.subscribers.get(agencyId)?.forEach((send) => send(event));
    } catch (error) {
      console.error('Événement temps réel illisible', error);
    }
  });
}

/** Abonne un écran aux événements de SON agence uniquement ; renvoie la fonction de désabonnement. */
export function subscribe(agencyId: string, send: (e: LiveEvent) => void) {
  start();
  const set = hub.subscribers.get(agencyId) ?? new Set();
  set.add(send);
  hub.subscribers.set(agencyId, set);
  return () => {
    set.delete(send);
    if (!set.size) hub.subscribers.delete(agencyId);
  };
}

/** Prévient les écrans de l'agence, au COMMIT de la transaction en cours. */
export function notifyAgency(tx: Tx, agencyId: string, event: LiveEvent) {
  return tx.execute(sql`select pg_notify(${CHANNEL}, ${JSON.stringify({ agencyId, ...event })})`);
}
