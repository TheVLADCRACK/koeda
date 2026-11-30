// Données de l'app livreur : copie locale (IndexedDB) pour un affichage immédiat et hors ligne,
// file d'actions envoyée dès que le réseau revient (CDC § 8.5.7). Aucune bibliothèque.

export type Item = { label: string; quantity: number };
export type Order = {
  id: string;
  number: string;
  status: 'in_progress' | 'delivered' | 'failed' | 'cancelled';
  type: 'delivery' | 'shipment' | 'return';
  amount: number;
  place: string;
  phone: string;
  phoneDisplay?: string;
  note: string | null;
  hour: number | null;
  launchedAt: string | null;
  closedAt: string | null;
  rescheduled: string | null;
  partner: string;
  partnerPhone: string;
  why: { reasonId: string | null; text: string | null } | null;
  items: Item[];
};
export type Snapshot = {
  driver: { id: string; name: string };
  agency: { name: string; city: string; prefix: string; phone: string | null; currency: string; decimals: number; timezone: string; commission: number | null };
  day: string;
  orders: Order[];
  reasons: { id: string; kind: 'cancel' | 'failure'; key: string | null; label: string | null }[];
  cash: {
    row: { received: number; delivered: number; failed: number; cancelled: number; collectedDay: number; handedDay: number; remaining: number; parcels: number };
    parcels: { id: string; number: number; status: string; partner: string; closedAt: string; items: Item[] }[];
    handovers: { number: number | null; amount: number; at: string; by: string | null }[];
  } | null;
  serverTime: string;
  syncedAt?: string;
};
export type Action = { id: string; orderId: string; action: 'deliver' | 'fail' | 'cancel'; amount?: number; reasonId?: string | null; text?: string; reschedule?: string; at: string };

// Adresse de l'API : fixée au build (VITE_API_URL) ; en développement dans le navigateur, le proxy Vite.
const API = (import.meta.env.VITE_API_URL as string | undefined) ?? '';

let db: Promise<IDBDatabase> | undefined;
function open() {
  db ??= new Promise((resolve, reject) => {
    const req = indexedDB.open('koeda-driver', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('kv');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return db;
}
export async function get<T>(key: string): Promise<T | undefined> {
  const d = await open();
  return new Promise((resolve, reject) => {
    const r = d.transaction('kv').objectStore('kv').get(key);
    r.onsuccess = () => resolve(r.result as T | undefined);
    r.onerror = () => reject(r.error);
  });
}
export async function set(key: string, value: unknown) {
  const d = await open();
  return new Promise<void>((resolve, reject) => {
    const tx = d.transaction('kv', 'readwrite');
    if (value === undefined) tx.objectStore('kv').delete(key);
    else tx.objectStore('kv').put(value, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

// shortcut: jeton gardé dans IndexedDB (sandbox de l'app) ; Keystore Android via un plugin quand on en aura validé un.
export const token = { get: () => get<string>('token'), set: (t: string | undefined) => set('token', t) };

export class SessionClosed extends Error {}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const t = await token.get();
  const res = await fetch(`${API}/api/driver${path}`, {
    ...init,
    headers: { 'content-type': 'application/json', ...(t && { authorization: `Bearer ${t}` }), ...init.headers },
  });
  const data = (await res.json().catch(() => ({}))) as T & { code?: string; remaining?: number };
  if (res.status === 401 && data.code !== 'invalid_code') throw new SessionClosed();
  if (!res.ok) throw Object.assign(new Error(data.code ?? 'error'), { data });
  return data;
}

export const VERSION = '0.1.0';
/** Modèle du téléphone tiré de l'agent (« Tecno Spark 10 ») ; vide si inconnu. */
export const deviceName = () => navigator.userAgent.match(/Android [\d.]+; ([^;)]+?)(?: Build|\))/)?.[1]?.slice(0, 80) ?? '';

export async function activate(phone: string, code: string) {
  const r = await call<{ token: string; driver: string; agency: string }>('/activate', { method: 'POST', body: JSON.stringify({ phone, code, device: deviceName() || undefined, version: VERSION }) });
  await token.set(r.token);
  return r;
}

export async function sync(): Promise<Snapshot> {
  const s = await call<Snapshot>('/sync');
  // Les actions pas encore envoyées restent appliquées sur la copie locale.
  const queue = (await get<Action[]>('queue')) ?? [];
  const snap = { ...s, orders: applyQueue(s.orders, queue), syncedAt: new Date().toISOString() };
  await set('snapshot', snap);
  return snap;
}

const STATUS = { deliver: 'delivered', fail: 'failed', cancel: 'cancelled' } as const;
export function applyQueue(orders: Order[], queue: Action[]): Order[] {
  return orders.map((o) => {
    const a = queue.filter((x) => x.orderId === o.id).at(-1);
    return a ? { ...o, status: STATUS[a.action], closedAt: a.at, ...(a.amount !== undefined && { amount: a.amount }) } : o;
  });
}

/** Ajoute l'action à la file (avec l'heure réelle) et l'applique tout de suite sur la copie locale. */
export async function enqueue(snap: Snapshot, a: Omit<Action, 'id' | 'at'>) {
  const action: Action = { ...a, id: crypto.randomUUID(), at: new Date().toISOString() };
  const queue = [...((await get<Action[]>('queue')) ?? []), action];
  await set('queue', queue);
  const next = { ...snap, orders: applyQueue(snap.orders, [action]) };
  await set('snapshot', next);
  return next;
}

/** Envoie la file ; chaque action a un identifiant : renvoyée, elle n'est appliquée qu'une fois côté serveur. */
export async function flush(): Promise<{ sent: number; rejected: { id: string; reason?: string }[] }> {
  const queue = (await get<Action[]>('queue')) ?? [];
  if (!queue.length) return { sent: 0, rejected: [] };
  const r = await call<{ results: { id: string; status: string; reason?: string }[] }>('/actions', { method: 'POST', body: JSON.stringify({ actions: queue }) });
  const done = new Set(r.results.map((x) => x.id));
  await set('queue', ((await get<Action[]>('queue')) ?? []).filter((x) => !done.has(x.id)));
  return { sent: r.results.filter((x) => x.status === 'applied').length, rejected: r.results.filter((x) => x.status === 'rejected') };
}

/** Support (décision du 29/11) : conversation du livreur avec l'équipe Koeda et FAQ publiée. */
export type Support = { conversation: { id: string; status: string } | null; messages: { id: string; author: 'agency' | 'koeda'; name: string; body: string; at: string }[]; faq: { id: string; category: string; question: string; answer: string }[] };
export const supportGet = (lang: string) => call<Support>(`/support?lang=${lang === 'en' ? 'en' : 'fr'}`);
export const supportSend = (body: string, clientRequestId: string) => call('/support/messages', { method: 'POST', body: JSON.stringify({ body, clientRequestId }) });

/** Mois précédents (au-delà des 30 jours gardés sur le téléphone), lus à la demande. */
export const history = (before?: string) => call<{ orders: Order[] }>(`/history${before ? `?before=${before}` : ''}`);

export const logout = async () => {
  await call('/logout', { method: 'POST', body: '{}' }).catch(() => undefined);
  await Promise.all([set('token', undefined), set('snapshot', undefined), set('queue', undefined)]);
};

/** Temps réel : un signal par commande lancée, retirée ou modifiée ; le détail est relu par /sync. */
export async function listen(onOrder: () => void, onState: (online: boolean) => void) {
  const t = await token.get();
  if (!t) return () => undefined;
  const es = new EventSource(`${API}/api/driver/events?token=${encodeURIComponent(t)}`);
  es.addEventListener('ready', () => onState(true));
  es.addEventListener('order', onOrder);
  es.onerror = () => onState(false);
  return () => es.close();
}

/** Montant sans devise (`128 400`), comme dans les chiffres de la carte sombre (D-10, D-15). */
export const amount = (n: number, s: Pick<Snapshot, 'agency'>, lang: string) =>
  new Intl.NumberFormat(lang, { minimumFractionDigits: s.agency.decimals, maximumFractionDigits: s.agency.decimals }).format(n / 10 ** s.agency.decimals || 0);

/** Montant selon la devise de l'agence (DESIGN.md) : `13 900 F` pour le franc CFA, `₦16,000` sinon. */
export const money = (n: number, s: Pick<Snapshot, 'agency'>, lang: string) =>
  s.agency.currency === 'XAF' || s.agency.currency === 'XOF'
    ? `${amount(n, s, lang)} F`
    : new Intl.NumberFormat(lang, { style: 'currency', currency: s.agency.currency, currencyDisplay: 'narrowSymbol', minimumFractionDigits: s.agency.decimals, maximumFractionDigits: s.agency.decimals }).format(n / 10 ** s.agency.decimals || 0);

/** Heure dans le fuseau de l'agence : `09 h 40` en français, `9:40 AM` en anglais. */
export const clock = (iso: string, timeZone: string, lang: string) =>
  lang === 'fr'
    ? new Intl.DateTimeFormat('fr', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone }).format(new Date(iso)).replace(':', ' h ')
    : new Intl.DateTimeFormat(lang, { hour: 'numeric', minute: '2-digit', timeZone }).format(new Date(iso));
