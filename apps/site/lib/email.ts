import 'server-only';
import { eq } from 'drizzle-orm';
import { decrypt } from './crypto';
import { db, schema } from './db';
import { env } from './env';

// Notification interne (nouvelle demande de contact). Facultative : sans clés SendPulse, la demande reste visible
// dans l'admin (/blog/admin/demandes). Les e-mails d'authentification, eux, sont envoyés par Neon Auth.
let token: { value: string; exp: number } | undefined;

export async function notifyInternal(subject: string, text: string) {
  const e = { ...env() };
  // Les valeurs saisies dans l'admin (Intégrations) priment sur le .env.
  const [row] = await db.select().from(schema.integrations).where(eq(schema.integrations.key, 'email')).limit(1).catch(() => []);
  if (row) {
    e.EMAIL_API_ID = row.meta.apiId ?? e.EMAIL_API_ID;
    e.EMAIL_API_SECRET = decrypt(row.ciphertext);
  }
  if (!e.EMAIL_API_ID || !e.EMAIL_API_SECRET || !e.EMAIL_FROM || !e.CONTACT_NOTIFICATION_EMAIL) return false;
  try {
    if (!token || token.exp < Date.now()) {
      const r = await fetch('https://api.sendpulse.com/oauth/access_token', {
        method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(5000),
        body: JSON.stringify({ grant_type: 'client_credentials', client_id: e.EMAIL_API_ID, client_secret: e.EMAIL_API_SECRET }),
      });
      const j = (await r.json()) as { access_token?: string; expires_in?: number };
      if (!j.access_token) throw new Error(`jeton refusé (${r.status})`);
      token = { value: j.access_token, exp: Date.now() + ((j.expires_in ?? 3600) - 60) * 1000 };
    }
    const html = `<pre style="font:14px/1.5 sans-serif;white-space:pre-wrap">${text.replace(/[<>&]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' })[c]!)}</pre>`;
    const res = await fetch('https://api.sendpulse.com/smtp/emails', {
      method: 'POST', signal: AbortSignal.timeout(8000),
      headers: { 'content-type': 'application/json', Authorization: `Bearer ${token.value}` },
      body: JSON.stringify({ email: { subject, text, html: Buffer.from(html).toString('base64'), from: { name: 'Site Koeda', email: e.EMAIL_FROM }, to: [{ email: e.CONTACT_NOTIFICATION_EMAIL }] } }),
    });
    if (!res.ok) throw new Error(`envoi refusé (${res.status})`);
    return true;
  } catch (err) {
    console.error('[e-mail] notification non envoyée', (err as Error).message);
    return false;
  }
}
