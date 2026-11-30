import 'server-only';
import { createSign } from 'node:crypto';
import { eq, sql } from 'drizzle-orm';
import { decrypt } from './crypto';
import { db, schema } from './db';
import { env } from './env';


// Google Search Console par compte de service (JWT signé avec node:crypto, aucune bibliothèque Google).
type Sa = { client_email: string; private_key: string };

async function serviceAccount(): Promise<{ sa: Sa; site: string } | null> {
  const [row] = await db.select().from(schema.integrations).where(eq(schema.integrations.key, 'search_console')).limit(1);
  const json = row ? decrypt(row.ciphertext) : env().GSC_SERVICE_ACCOUNT_JSON;
  const site = row?.meta.siteUrl ?? env().GSC_SITE_URL;
  if (!json || !site) return null;
  return { sa: JSON.parse(json) as Sa, site };
}

async function accessToken(sa: Sa) {
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const unsigned = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/webmasters.readonly', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 })}`;
  const sig = createSign('RSA-SHA256').update(unsigned).sign(sa.private_key, 'base64url');
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', signal: AbortSignal.timeout(10000),
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${unsigned}.${sig}` }),
  });
  const j = (await res.json()) as { access_token?: string; error_description?: string };
  if (!j.access_token) throw new Error(`Search Console : jeton refusé (${j.error_description ?? res.status})`);
  return j.access_token;
}

/** Teste la connexion (bouton de l'admin). */
export async function testSearchConsole() {
  const c = await serviceAccount();
  if (!c) return { ok: false, message: 'Non configuré' };
  try {
    const token = await accessToken(c.sa);
    const res = await fetch(`https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(c.site)}`, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(10000) });
    return res.ok ? { ok: true, message: 'Connexion réussie' } : { ok: false, message: `Accès refusé à la propriété (${res.status})` };
  } catch (e) {
    return { ok: false, message: (e as Error).message };
  }
}

/** Synchronise les 3 derniers jours disponibles (données Google décalées de 2 à 3 jours), par page et requête. */
export async function syncSearchConsole() {
  const c = await serviceAccount();
  if (!c) return 'non configuré';
  const token = await accessToken(c.sa);
  const day = (d: number) => new Date(Date.now() - d * 864e5).toISOString().slice(0, 10);
  let n = 0;
  for (let d = 5; d >= 3; d--) {
    const date = day(d);
    const res = await fetch(`https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(c.site)}/searchAnalytics/query`, {
      method: 'POST', signal: AbortSignal.timeout(20000), headers: { Authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ startDate: date, endDate: date, dimensions: ['page', 'query'], rowLimit: 5000 }),
    });
    if (!res.ok) throw new Error(`Search Console : requête refusée (${res.status})`);
    const j = (await res.json()) as { rows?: { keys: [string, string]; clicks: number; impressions: number; ctr: number; position: number }[] };
    const rows = (j.rows ?? []).map((r) => ({ day: date, page: new URL(r.keys[0]).pathname, query: r.keys[1].slice(0, 300), clicks: r.clicks, impressions: r.impressions, ctr: r.ctr, position: r.position }));
    for (let i = 0; i < rows.length; i += 500) {
      await db.insert(schema.searchConsoleDaily).values(rows.slice(i, i + 500)).onConflictDoUpdate({
        target: [schema.searchConsoleDaily.day, schema.searchConsoleDaily.page, schema.searchConsoleDaily.query],
        set: { clicks: sql`excluded.clicks`, impressions: sql`excluded.impressions`, ctr: sql`excluded.ctr`, position: sql`excluded.position` },
      });
    }
    n += rows.length;
  }
  return `${n} lignes`;
}
