import 'server-only';
import { AwsClient } from 'aws4fetch';
import { env } from './env';

// Neon Object Storage (S3, SigV4, adressage par chemin). Bucket public en lecture : médias du blog et APK.
let client: AwsClient | undefined;
const s3 = () =>
  (client ??= new AwsClient({
    accessKeyId: env().NEON_STORAGE_ACCESS_KEY_ID,
    secretAccessKey: env().NEON_STORAGE_SECRET_ACCESS_KEY,
    region: env().NEON_STORAGE_REGION,
    service: 's3',
  }));

const objectUrl = (key: string) => `${env().NEON_STORAGE_ENDPOINT}/${env().NEON_STORAGE_BUCKET}/${key.split('/').map(encodeURIComponent).join('/')}`;

export const publicUrl = (key: string) => `${env().NEON_STORAGE_PUBLIC_URL}/${key}`;

export async function putObject(key: string, body: Uint8Array | ArrayBuffer, contentType: string, extra: Record<string, string> = {}) {
  const res = await s3().fetch(objectUrl(key), {
    method: 'PUT',
    body: body as BodyInit,
    headers: { 'content-type': contentType, 'cache-control': 'public, max-age=31536000, immutable', ...extra },
  });
  if (!res.ok) throw new Error(`Stockage : envoi refusé (${res.status}) ${await res.text()}`);
}

export async function deleteObject(key: string) {
  const res = await s3().fetch(objectUrl(key), { method: 'DELETE' });
  if (!res.ok && res.status !== 404) throw new Error(`Stockage : suppression refusée (${res.status})`);
}

/** Vérifie que les en-têtes servis par le bucket sont ceux attendus (APK : Content-Type, Content-Disposition). */
export async function headObject(key: string) {
  const res = await fetch(publicUrl(key), { method: 'HEAD' });
  return { ok: res.ok, type: res.headers.get('content-type'), disposition: res.headers.get('content-disposition'), length: res.headers.get('content-length') };
}
