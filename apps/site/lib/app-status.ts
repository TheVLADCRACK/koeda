import 'server-only';
import { env } from './env';

let last = { at: 0, up: true };

/** L'app répond-elle ? Résultat gardé 30 s en mémoire ; délai court pour ne jamais bloquer le site. */
export async function appUp() {
  if (Date.now() - last.at < 30_000) return last.up;
  const url = `${env().NEXT_PUBLIC_APP_URL.replace(/\/$/, '')}/api/health`;
  let up = false;
  try {
    up = (await fetch(url, { signal: AbortSignal.timeout(2500), cache: 'no-store' })).ok;
  } catch {
    up = false; // délai dépassé ou VPS injoignable
  }
  last = { at: Date.now(), up };
  return up;
}
