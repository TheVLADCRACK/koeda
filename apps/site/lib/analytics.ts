import 'server-only';
import { randomBytes } from 'node:crypto';
import { eq, sql } from 'drizzle-orm';
import { sha256 } from './crypto';
import { db, schema } from './db';

// Mesure sans cookie : visiteur = SHA-256(sel du jour ‖ IP ‖ navigateur). Le sel est aléatoire, régénéré chaque jour
// et détruit le lendemain : impossible de relier deux journées ni de retrouver une IP. L'IP n'est jamais stockée.
const salts = new Map<string, string>();
export const today = () => new Date().toISOString().slice(0, 10);

async function dailySalt(day: string) {
  const hit = salts.get(day);
  if (hit) return hit;
  const key = `salt:${day}`;
  await db.insert(schema.settings).values({ key, value: randomBytes(32).toString('hex') }).onConflictDoNothing();
  const [row] = await db.select().from(schema.settings).where(eq(schema.settings.key, key)).limit(1);
  const salt = String(row!.value);
  salts.clear();
  salts.set(day, salt);
  return salt;
}

export async function visitorHash(ip: string, ua: string) {
  const day = today();
  return { day, visitor: sha256(`${await dailySalt(day)}|${ip}|${ua}`).slice(0, 32) };
}

/** Purge quotidienne : sels des jours passés détruits. */
export async function dropOldSalts() {
  await db.delete(schema.settings).where(sql`${schema.settings.key} like 'salt:%' and ${schema.settings.key} < ${`salt:${today()}`}`);
}

/** Source lisible à partir du référent et des UTM. */
export function sourceOf(referrer: string | undefined, utmSource: string | undefined, siteHost: string) {
  if (utmSource) return utmSource.toLowerCase().slice(0, 40);
  if (!referrer) return 'direct';
  let host = '';
  try {
    host = new URL(referrer).hostname.replace(/^www\./, '');
  } catch {
    return 'direct'; // référent illisible
  }
  if (!host || host === siteHost) return 'direct';
  const rules: [RegExp, string][] = [
    [/google\./, 'google'], [/bing\.com/, 'bing'], [/duckduckgo/, 'duckduckgo'], [/yahoo\./, 'yahoo'], [/yandex/, 'yandex'],
    [/whatsapp|wa\.me/, 'whatsapp'], [/facebook|fb\.com|fb\.me|messenger/, 'facebook'], [/instagram/, 'instagram'],
    [/tiktok/, 'tiktok'], [/linkedin|lnkd\.in/, 'linkedin'], [/t\.co$|twitter|x\.com/, 'x'], [/snapchat/, 'snapchat'],
    [/chatgpt|openai|perplexity|claude\.ai|gemini|copilot/, 'ia'], [/koeda\.nerix\.site|nerix\.site/, 'koeda'],
  ];
  return rules.find(([r]) => r.test(host))?.[1] ?? host.slice(0, 60);
}
