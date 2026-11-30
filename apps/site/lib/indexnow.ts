import 'server-only';
import { env } from './env';

/** Signale des adresses nouvelles ou modifiées à IndexNow (Bing, Yandex, Seznam…). Ne lève jamais d'erreur. */
export async function indexNow(paths: string[]) {
  const key = env().INDEXNOW_KEY;
  const site = env().NEXT_PUBLIC_SITE_URL;
  if (!key || !site.startsWith('https://') || !paths.length) return;
  try {
    const host = new URL(site).host;
    await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST', signal: AbortSignal.timeout(5000), headers: { 'content-type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ host, key, keyLocation: `${site}/indexnow-key`, urlList: paths.map((p) => `${site}${p}`) }),
    });
  } catch (e) {
    console.warn('[indexnow] envoi impossible', (e as Error).message);
  }
}
