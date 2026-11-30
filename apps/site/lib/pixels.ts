import 'server-only';
import { db, schema } from './db';
import { decrypt } from './crypto';

// API de conversion des plateformes publicitaires. Chaque envoi serveur porte le même identifiant d'événement
// que le pixel du navigateur (déduplication). Les réponses sont journalisées pour le diagnostic.
export type Platform = 'meta' | 'tiktok' | 'snapchat' | 'linkedin' | 'google_ads' | 'ga4';
export const PLATFORMS: { id: Platform; name: string; idLabel: string; tokenLabel: string }[] = [
  { id: 'meta', name: 'Meta (Facebook, Instagram)', idLabel: 'Identifiant du pixel', tokenLabel: "Jeton de l'API de conversion" },
  { id: 'tiktok', name: 'TikTok', idLabel: 'Identifiant du pixel', tokenLabel: "Jeton de l'API Events" },
  { id: 'snapchat', name: 'Snapchat', idLabel: 'Identifiant du pixel', tokenLabel: "Jeton de l'API de conversion" },
  { id: 'linkedin', name: 'LinkedIn', idLabel: 'Identifiant partenaire', tokenLabel: "Jeton de l'API de conversion" },
  { id: 'google_ads', name: 'Google Ads', idLabel: 'Identifiant (AW-…)', tokenLabel: 'Libellé de conversion inscription' },
  { id: 'ga4', name: 'Google Analytics 4', idLabel: 'Identifiant de mesure (G-…)', tokenLabel: "Secret de l'API Measurement Protocol" },
];

type Conv = { eventId: string; name: 'CompleteRegistration' | 'Lead' | 'Download'; ip?: string; ua?: string; url?: string; plan?: string; country?: string; at?: Date };
type Row = typeof schema.pixels.$inferSelect;

const ENV: Record<Platform, [string, string]> = {
  meta: ['META_PIXEL_ID', 'META_CAPI_TOKEN'], tiktok: ['TIKTOK_PIXEL_ID', 'TIKTOK_EVENTS_TOKEN'], snapchat: ['SNAPCHAT_PIXEL_ID', 'SNAPCHAT_CAPI_TOKEN'],
  linkedin: ['LINKEDIN_PARTNER_ID', 'LINKEDIN_CAPI_TOKEN'], google_ads: ['GOOGLE_ADS_ID', 'GOOGLE_ADS_CONVERSION_LABEL_SIGNUP'], ga4: ['GA4_MEASUREMENT_ID', 'GA4_API_SECRET'],
};

/** Réglages effectifs : ceux de l'admin priment ; sinon les valeurs par défaut du .env. */
export async function activePixels(): Promise<{ platform: Platform; pixelId: string; token: string | null; testCode: string | null; extra: Record<string, string> }[]> {
  const rows: Row[] = await db.select().from(schema.pixels);
  const byId = new Map(rows.map((r) => [r.platform, r]));
  return PLATFORMS.flatMap(({ id }) => {
    const r = byId.get(id);
    if (r) {
      if (!r.enabled || !r.pixelId) return [];
      return [{ platform: id, pixelId: r.pixelId, token: r.tokenCiphertext ? decrypt(r.tokenCiphertext) : null, testCode: r.testMode ? r.testCode : null, extra: r.extra }];
    }
    const [idVar, tokVar] = ENV[id];
    const pixelId = process.env[idVar];
    return pixelId ? [{ platform: id, pixelId, token: process.env[tokVar] || null, testCode: null, extra: {} }] : [];
  });
}

async function send(platform: Platform, eventId: string, url: string, init: RequestInit) {
  let ok = false;
  let status: number | null = null;
  let response = '';
  try {
    const res = await fetch(url, { ...init, signal: AbortSignal.timeout(5000) });
    status = res.status;
    ok = res.ok;
    response = (await res.text()).slice(0, 500);
  } catch (e) {
    response = (e as Error).message.slice(0, 500);
  }
  await db.insert(schema.conversionDispatchLog).values({ eventId, platform, ok, status, response: response.replace(/access_token=[^&"]+/g, 'access_token=***') });
}

/** Envoie une conversion à chaque plateforme active qui a un jeton serveur. Ne lève jamais d'erreur. */
export async function dispatchConversion(c: Conv) {
  let list: Awaited<ReturnType<typeof activePixels>> = [];
  try {
    list = await activePixels();
  } catch (e) {
    console.error('[pixels] lecture impossible', (e as Error).message);
    return;
  }
  const time = Math.floor((c.at ?? new Date()).getTime() / 1000);
  const json = (body: unknown, headers: Record<string, string> = {}) => ({ method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
  await Promise.allSettled(
    list.filter((p) => p.token).map((p) => {
      const token = p.token!;
      switch (p.platform) {
        case 'meta':
          return send('meta', c.eventId, `https://graph.facebook.com/v21.0/${encodeURIComponent(p.pixelId)}/events?access_token=${encodeURIComponent(token)}`, json({
            data: [{ event_name: c.name, event_time: time, event_id: c.eventId, action_source: 'website', event_source_url: c.url, user_data: { client_ip_address: c.ip, client_user_agent: c.ua, country: c.country ? [c.country.toLowerCase()] : undefined }, custom_data: c.plan ? { content_name: c.plan } : undefined }],
            ...(p.testCode ? { test_event_code: p.testCode } : {}),
          }));
        case 'tiktok':
          return send('tiktok', c.eventId, 'https://business-api.tiktok.com/open_api/v1.3/event/track/', json({
            event_source: 'web', event_source_id: p.pixelId, ...(p.testCode ? { test_event_code: p.testCode } : {}),
            data: [{ event: c.name, event_time: time, event_id: c.eventId, user: { ip: c.ip, user_agent: c.ua }, page: { url: c.url } }],
          }, { 'Access-Token': token }));
        case 'snapchat':
          return send('snapchat', c.eventId, `https://tr.snapchat.com/v3/${encodeURIComponent(p.pixelId)}/events?access_token=${encodeURIComponent(token)}`, json({
            data: [{ event_name: c.name === 'CompleteRegistration' ? 'SIGN_UP' : c.name === 'Download' ? 'APP_INSTALL' : 'SUBSCRIBE', event_time: time, event_id: c.eventId, action_source: 'WEB', event_source_url: c.url, user_data: { client_ip_address: c.ip, client_user_agent: c.ua } }],
          }));
        case 'linkedin': {
          const rule = p.extra.conversionRule;
          if (!rule) return Promise.resolve();
          return send('linkedin', c.eventId, 'https://api.linkedin.com/rest/conversionEvents', json(
            { conversion: `urn:lla:llaPartnerConversion:${rule}`, conversionHappenedAt: time * 1000, eventId: c.eventId, user: { userIds: [] } },
            { Authorization: `Bearer ${token}`, 'LinkedIn-Version': '202410', 'X-Restli-Protocol-Version': '2.0.0' },
          ));
        }
        case 'ga4':
          return send('ga4', c.eventId, `https://www.google-analytics.com/mp/collect?measurement_id=${encodeURIComponent(p.pixelId)}&api_secret=${encodeURIComponent(token)}`, json({
            client_id: c.eventId, events: [{ name: c.name === 'CompleteRegistration' ? 'sign_up' : c.name === 'Download' ? 'file_download' : 'generate_lead', params: { event_id: c.eventId, plan: c.plan } }],
          }));
        default:
          // shortcut: Google Ads côté serveur exige OAuth (Google Ads API) ; la conversion passe par le gtag du navigateur.
          return Promise.resolve();
      }
    }),
  );
}
